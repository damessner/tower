package com.damessner.tower.core.content

import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.EnemyBehavior
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.model.GameMap
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull

class ContentValidationException(message: String) : IllegalArgumentException(message)

class GameContentParser(private val json: Json = Json) {
    fun parse(source: String): GameContent {
        val content = json.decodeFromString(GameContent.serializer(), source)
        validate(content)
        return content
    }

    private fun validate(content: GameContent) {
        checkThat(content.version == 1) { "Unsupported content version ${content.version}" }
        checkThat(content.maps.isNotEmpty()) { "At least one map is required" }
        checkThat(content.towers.isNotEmpty()) { "At least one tower is required" }
        checkThat(content.enemies.isNotEmpty()) { "At least one enemy is required" }
        checkThat(content.settings.maxTowerLevel == 3) { "Baseline content requires three tower levels" }
        checkUnique(content.maps.map { it.id }, "map")
        checkUnique(content.towers.map { it.id }, "tower")
        checkUnique(content.enemies.map { it.id }, "enemy")

        val mapIds = content.maps.map { it.id }.toSet()
        val enemyIds = content.enemies.map { it.id }.toSet()

        content.maps.forEachIndexed { index, map ->
            checkThat(map.order == index + 1) { "Map ${map.id} has a non-consecutive order" }
            val expectedUnlock = if (index == 0) null else content.maps[index - 1].id
            checkThat(map.unlockAfter == expectedUnlock) { "Map ${map.id} has an invalid unlock chain" }
            checkThat(map.waves.size == 10) { "Map ${map.id} must contain ten waves" }
            checkThat(map.startingGold == null || map.startingGold > 0) { "Map ${map.id} has invalid starting gold" }
            checkThat(map.startingLives == null || map.startingLives > 0) { "Map ${map.id} has invalid starting lives" }
            checkColor(map.theme.field, "map ${map.id} field")
            checkColor(map.theme.path, "map ${map.id} path")
            checkColor(map.theme.accent, "map ${map.id} accent")
            validateGeometry(map)
            map.waves.forEachIndexed { waveIndex, wave ->
                checkThat(wave.wave == waveIndex + 1) { "Map ${map.id} has non-consecutive waves" }
                checkThat(wave.groups.isNotEmpty()) { "Map ${map.id} wave ${wave.wave} is empty" }
                wave.groups.forEach { group ->
                    checkThat(group.enemy in enemyIds) { "Unknown enemy ${group.enemy} in map ${map.id}" }
                    checkThat(group.count > 0) { "Spawn counts must be positive" }
                    checkThat(group.interval > 0.0) { "Spawn intervals must be positive" }
                    checkThat(group.delay >= 0.0) { "Spawn delays cannot be negative" }
                }
            }
        }

        content.towers.forEach { tower ->
            checkThat(tower.unlockMap in mapIds) { "Tower ${tower.id} references an unknown map" }
            checkThat(tower.upgradeCosts.size == content.settings.maxTowerLevel - 1) {
                "Tower ${tower.id} has the wrong number of upgrade costs"
            }
            checkThat(tower.range > 0.0 && tower.damage > 0.0 && tower.cooldown > 0.0) {
                "Tower ${tower.id} has invalid combat stats"
            }
            checkColor(tower.color, "tower ${tower.id} color")
            checkColor(tower.accent, "tower ${tower.id} accent")
        }

        content.enemies.forEach { enemy ->
            checkThat(enemy.introducedMap in mapIds) { "Enemy ${enemy.id} references an unknown map" }
            checkThat(enemy.health > 0.0 && enemy.speed > 0.0) { "Enemy ${enemy.id} has invalid stats" }
            checkThat(enemy.leakDamage > 0) { "Enemy ${enemy.id} has invalid leak damage" }
            if (EnemyBehavior.SPAWNER in enemy.behaviors) {
                val spawnEnemy = (enemy.parameters["spawnEnemy"] as? JsonPrimitive)?.contentOrNull
                val spawnInterval = (enemy.parameters["spawnInterval"] as? JsonPrimitive)?.doubleOrNull
                val spawnCount = (enemy.parameters["spawnCount"] as? JsonPrimitive)?.intOrNull
                checkThat(spawnEnemy in enemyIds) { "Enemy ${enemy.id} references an unknown spawned enemy" }
                checkThat(spawnInterval != null && spawnInterval > 0.0) {
                    "Enemy ${enemy.id} has an invalid spawn interval"
                }
                checkThat(spawnCount != null && spawnCount > 0) { "Enemy ${enemy.id} has an invalid spawn count" }
            }
            checkColor(enemy.color, "enemy ${enemy.id} color")
            checkColor(enemy.accent, "enemy ${enemy.id} accent")
        }
    }

    private fun validateGeometry(map: GameMap) {
        checkThat(map.path.size >= 2) { "Map ${map.id} needs at least two waypoints" }
        checkUnique(map.plots, "plot in map ${map.id}")
        val pathCells = mutableSetOf<Cell>()

        map.path.zipWithNext().forEach { (start, end) ->
            checkThat(start.x == end.x || start.y == end.y) { "Map ${map.id} has a diagonal segment" }
            val dx = (end.x - start.x).coerceIn(-1, 1)
            val dy = (end.y - start.y).coerceIn(-1, 1)
            var current = start
            pathCells += current
            while (current != end) {
                current = Cell(current.x + dx, current.y + dy)
                pathCells += current
                checkThat(pathCells.size <= 1_000) { "Map ${map.id} path does not terminate" }
            }
        }

        map.plots.forEach { plot ->
            checkThat(plot.x in 0 until GRID_COLUMNS && plot.y in 0 until GRID_ROWS) {
                "Map ${map.id} plot $plot is outside the grid"
            }
            checkThat(plot !in pathCells) { "Map ${map.id} plot $plot overlaps the path" }
            checkThat(pathCells.any { it.manhattanDistanceTo(plot) == 1 }) {
                "Map ${map.id} plot $plot is not adjacent to the path"
            }
        }
    }

    private fun checkUnique(values: List<Any?>, label: String) {
        checkThat(values.distinct().size == values.size) { "Duplicate $label identifiers" }
    }

    private fun checkColor(value: String, label: String) {
        checkThat(COLOR_REGEX.matches(value)) { "Invalid $label color $value" }
    }

    private fun checkThat(value: Boolean, message: () -> String) {
        if (!value) throw ContentValidationException(message())
    }

    private companion object {
        const val GRID_COLUMNS = 16
        const val GRID_ROWS = 10
        val COLOR_REGEX = Regex("^#[0-9a-fA-F]{6}$")
    }
}
