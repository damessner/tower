package com.damessner.tower.core.progress

import org.junit.Assert.assertEquals
import org.junit.Test

class SaveDataCodecTest {
    @Test
    fun roundTripsSaveData() {
        val save = SaveData(
            selectedMapId = "desert",
            unlockedMapIds = listOf("greenfield", "desert"),
            completedMapIds = listOf("greenfield"),
            settings = PlayerSettings(
                soundEnabled = false,
                hapticsEnabled = true,
                gameSpeed = 2,
                autoStartWaves = true,
            ),
        )

        assertEquals(save, SaveDataCodec.decodeOrDefault(SaveDataCodec.encode(save)))
    }

    @Test
    fun missingOrCorruptSaveFallsBackToDefaults() {
        assertEquals(SaveData(), SaveDataCodec.decodeOrDefault(null))
        assertEquals(SaveData(), SaveDataCodec.decodeOrDefault("not-json"))
        assertEquals(SaveData(), SaveDataCodec.decodeOrDefault("""{"version":99}"""))
    }
}
