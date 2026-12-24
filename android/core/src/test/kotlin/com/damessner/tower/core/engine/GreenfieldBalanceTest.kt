package com.damessner.tower.core.engine

import com.damessner.tower.core.content.GameContentParser
import com.damessner.tower.core.model.Cell
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GreenfieldBalanceTest {
    @Test
    fun baselineBudgetCanWinWithSimpleBuildStrategy() {
        val content = GameContentParser().parse(
            checkNotNull(javaClass.getResource("/game-content.json")).readText(),
        )
        val engine = GameEngine(content, "greenfield")
        assertTrue(engine.placeTower("arrow", Cell(3, 2)))
        assertTrue(engine.placeTower("tesla", Cell(5, 4)))
        val buildOrder = listOf(
            "frost" to Cell(3, 6),
            "cannon" to Cell(12, 6),
            "arrow" to Cell(11, 2),
            "cannon" to Cell(8, 4),
            "frost" to Cell(14, 5),
            "tesla" to Cell(14, 7),
        )
        var buildIndex = 0
        var waves = 0

        while (engine.state.status != MatchStatus.WON && engine.state.status != MatchStatus.LOST && waves < 10) {
            if (engine.state.status == MatchStatus.READY) {
                var spent = true
                while (spent) {
                    spent = false
                    if (buildIndex < buildOrder.size) {
                        val (towerId, cell) = buildOrder[buildIndex]
                        val definition = engine.towerDefinition(towerId)
                        if (engine.state.gold >= definition.cost && engine.placeTower(towerId, cell)) {
                            buildIndex += 1
                            spent = true
                            continue
                        }
                    }
                    if (buildIndex >= buildOrder.size) {
                        val upgrade = engine.state.towers
                            .filter { it.level < content.settings.maxTowerLevel }
                            .sortedWith(compareBy({ it.level }, { it.id }))
                            .firstOrNull { tower ->
                                val cost = engine.upgradeCostFor(tower.id)
                                cost != null && engine.state.gold >= cost
                            }
                        if (upgrade != null && engine.upgradeTower(upgrade.id)) spent = true
                    }
                }
                assertTrue(engine.startWave())
            }

            var elapsed = 0.0
            while (engine.state.status == MatchStatus.RUNNING && elapsed < 300.0) {
                engine.advanceSimulation(0.5)
                elapsed += 0.5
            }
            assertTrue("Wave $waves did not finish", engine.state.status != MatchStatus.RUNNING)
            waves += 1
        }

        assertEquals(
            "Wave ${engine.state.currentWave}, lives ${engine.state.lives}, gold ${engine.state.gold}, towers ${engine.state.towers}",
            MatchStatus.WON,
            engine.state.status,
        )
        assertEquals(10, engine.state.currentWave)
        assertTrue(engine.state.lives > 0)
    }
}
