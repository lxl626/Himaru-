package app.panda.mobile

import android.content.Context
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit

/**
 * 离线下载：把播放地址抓成本地文件。
 * 只处理直链文件（mp4/mkv/webm）；HLS 由调用方拒绝并给出提示。
 */
class MediaDownloads(private val context: Context) {
    private val root = File(context.filesDir, "downloads").apply { mkdirs() }
    private val indexFile = File(context.filesDir, "downloads.json")
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()
    private val pool = Executors.newFixedThreadPool(2) { runnable ->
        Thread(runnable, "himaru-download").apply { isDaemon = true }
    }
    private val entries = ConcurrentHashMap<String, Entry>()
    private val tasks = ConcurrentHashMap<String, Future<*>>()
    private val lock = Any()

    class Entry(
        val id: String,
        val title: String,
        val episode: Int,
        val url: String,
    ) {
        @Volatile var state = "running"
        @Volatile var downloaded = 0L
        @Volatile var total = 0L
        @Volatile var error: String? = null
        @Volatile var file: File? = null
    }

    init {
        load()
    }

    private fun load() {
        try {
            if (!indexFile.exists()) return
            val array = JsonParser.parseString(indexFile.readText()).asJsonArray
            array.forEach { element ->
                val item = element.asJsonObject
                val id = item.get("id")?.asString ?: return@forEach
                val entry = Entry(id, item.get("title")?.asString ?: "", item.get("episode")?.asInt ?: 0, item.get("url")?.asString ?: "")
                val file = item.get("file")?.asString?.let { File(root, it) }
                if (file != null && file.exists()) {
                    entry.state = "done"
                    entry.file = file
                    entry.total = file.length()
                    entry.downloaded = file.length()
                    entries[id] = entry
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun persist() = synchronized(lock) {
        try {
            val array = JsonArray()
            entries.values.filter { it.state == "done" }.forEach { entry ->
                array.add(JsonObject().apply {
                    addProperty("id", entry.id)
                    addProperty("title", entry.title)
                    addProperty("episode", entry.episode)
                    addProperty("url", entry.url)
                    addProperty("file", entry.file?.name ?: "")
                })
            }
            indexFile.writeText(array.toString())
        } catch (_: Exception) {
        }
    }

    fun list(): JsonArray = JsonArray().apply {
        entries.values.sortedByDescending { it.id }.forEach { entry ->
            add(JsonObject().apply {
                addProperty("id", entry.id)
                addProperty("title", entry.title)
                addProperty("episode", entry.episode)
                addProperty("state", entry.state)
                addProperty("downloaded", entry.downloaded)
                addProperty("total", entry.total)
                entry.error?.let { addProperty("error", it) }
            })
        }
    }

    fun start(url: String, title: String, episode: Int): JsonObject {
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
            return JsonObject().apply { addProperty("error", "无效地址") }
        }
        if (url.contains(".m3u8", ignoreCase = true)) {
            return JsonObject().apply { addProperty("error", "HLS 流暂不支持离线下载") }
        }
        // 去重：同一地址 + 剧集已完成或正在下载时不再重复下载，直接返回既有任务。
        val existing = entries.values.firstOrNull {
            it.url == url && it.title == title && it.episode == episode && (it.state == "done" || it.state == "running")
        }
        if (existing != null) {
            return JsonObject().apply {
                addProperty("id", existing.id)
                addProperty("duplicate", true)
                addProperty("state", existing.state)
            }
        }
        val id = UUID.randomUUID().toString().replace("-", "")
        val entry = Entry(id, title, episode, url)
        entries[id] = entry
        tasks[id] = pool.submit { run(entry) }
        return JsonObject().apply { addProperty("id", id) }
    }

    private fun run(entry: Entry) {
        val extension = entry.url.substringBefore('?').substringAfterLast('.', "mp4").take(5).ifEmpty { "mp4" }
        val target = File(root, "${entry.id}.$extension")
        val part = File(root, "${entry.id}.part")
        try {
            val request = Request.Builder().url(entry.url).header("User-Agent", "Himaru/${appVersion()}").build()
            client.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    entry.state = "error"
                    entry.error = "HTTP ${response.code}"
                    return
                }
                val body = response.body ?: run {
                    entry.state = "error"
                    entry.error = "空响应"
                    return
                }
                entry.total = body.contentLength()
                body.byteStream().use { input ->
                    part.outputStream().buffered(64 * 1024).use { output ->
                        val buffer = ByteArray(64 * 1024)
                        while (true) {
                            if (Thread.currentThread().isInterrupted) throw InterruptedException()
                            val read = input.read(buffer)
                            if (read < 0) break
                            output.write(buffer, 0, read)
                            entry.downloaded += read
                        }
                    }
                }
            }
            if (!part.renameTo(target)) {
                entry.state = "error"
                entry.error = "无法保存文件"
                return
            }
            entry.file = target
            entry.state = "done"
            entry.downloaded = target.length()
            entry.total = target.length()
            persist()
        } catch (error: Exception) {
            part.delete()
            entry.state = "error"
            entry.error = error.message ?: "下载失败"
        } finally {
            tasks.remove(entry.id)
        }
    }

    fun remove(id: String): Boolean {
        tasks.remove(id)?.cancel(true)
        val entry = entries.remove(id) ?: return false
        entry.file?.delete()
        File(root, "${entry.id}.part").delete()
        persist()
        return true
    }

    fun file(id: String): File? {
        val entry = entries[id] ?: return null
        return entry.file?.takeIf { it.exists() }
    }

    private fun appVersion(): String = try {
        context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: "1"
    } catch (_: Exception) {
        "1"
    }
}
