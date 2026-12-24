package com.damessner.tower.core.progress

import com.damessner.tower.core.content.GameContentParser
import com.damessner.tower.core.model.GameContent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class ProgressionTest {
    private lateinit var content: GameContent

    @Before
    fun setUp() {
        val source = checkNotNull(javaClass.getResource("/game-content.json")).readText()
        content = GameContentParser().parse(source)
    }

    @Test
    fun newSaveOnlyHasStartingContent() {
        val save = Progression.reconcile(content, SaveData())

        assertEquals(listOf("greenfield"), save.unlockedMapIds)
        assertEquals(4, Progression.availableTowers(content, save).size)
    }

    @Test
    fun completingMapsUnlocksTheFullRoster() {
        var save = SaveData()
        save = Progression.completeMap(content, save, "greenfield")
        assertEquals(listOf("greenfield", "desert"), save.unlockedMapIds)
        assertEquals(8, Progression.availableTowers(content, save).size)

        save = Progression.completeMap(content, save, "desert")
        save = Progression.completeMap(content, save, "frostpeak")
        assertEquals(16, Progression.availableTowers(content, save).size)
        assertTrue("void" in save.unlockedMapIds)
    }

    @Test
    fun repeatedCompletionIsIdempotent() {
        val once = Progression.completeMap(content, SaveData(), "greenfield")
        val twice = Progression.completeMap(content, once, "greenfield")

        assertEquals(once, twice)
    }

    @Test
    fun lockedMapCannotBeSelected() {
        assertThrows(IllegalArgumentException::class.java) {
            Progression.selectMap(content, SaveData(), "void")
        }
    }

    @Test
    fun reconcileRepairsUnknownAndEarnedUnlocks() {
        val broken = SaveData(
            selectedMapId = "missing",
            unlockedMapIds = listOf("missing"),
            completedMapIds = listOf("greenfield", "missing"),
        )

        val repaired = Progression.reconcile(content, broken)

        assertEquals("greenfield", repaired.selectedMapId)
        assertEquals(listOf("greenfield", "desert"), repaired.unlockedMapIds)
        assertEquals(listOf("greenfield"), repaired.completedMapIds)
    }
}
