package com.damessner.tower.core.progress

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json

@Serializable
data class SaveData(
    val version: Int = 1,
    val selectedMapId: String = "greenfield",
    val unlockedMapIds: List<String> = listOf("greenfield"),
    val completedMapIds: List<String> = emptyList(),
    val settings: PlayerSettings = PlayerSettings(),
)

@Serializable
data class PlayerSettings(
    val soundEnabled: Boolean = true,
    val hapticsEnabled: Boolean = true,
    val gameSpeed: Int = 1,
    val autoStartWaves: Boolean = false,
)

object SaveDataCodec {
    private val json = Json

    fun encode(save: SaveData): String = json.encodeToString(SaveData.serializer(), save)

    fun decodeOrDefault(source: String?): SaveData {
        if (source == null) return SaveData()
        return try {
            val save = json.decodeFromString(SaveData.serializer(), source)
            if (save.version != 1 || save.settings.gameSpeed !in 1..3) SaveData() else save
        } catch (_: SerializationException) {
            SaveData()
        } catch (_: IllegalArgumentException) {
            SaveData()
        }
    }
}
