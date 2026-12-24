package com.damessner.tower.core.content

import com.damessner.tower.core.model.Cell
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class GameContentParserTest {
    private val source = checkNotNull(javaClass.getResource("/game-content.json")).readText()
    private val parser = GameContentParser()

    @Test
    fun loadsCanonicalContent() {
        val content = parser.parse(source)

        assertEquals(4, content.maps.size)
        assertEquals(16, content.towers.size)
        assertEquals(12, content.enemies.size)
        assertEquals(10, content.maps[0].waves.size)
        assertEquals(Cell(-1, 1), content.maps[0].path.first())
        assertEquals(400, content.settings.startingGold)
        assertEquals(700, content.maps[1].startingGold)
        assertEquals(50, content.maps[1].startingLives)
        assertEquals(700, content.maps[2].startingGold)
        assertEquals(50, content.maps[2].startingLives)
        assertEquals(1000, content.maps[3].startingGold)
        assertEquals(50, content.maps[3].startingLives)
    }

    @Test
    fun rejectsUnknownTowerMap() {
        val broken = mutateRoot { root ->
            val towers = root.getValue("towers").jsonArray.toMutableList()
            val tower = towers[0].jsonObject.toMutableMap()
            tower["unlockMap"] = JsonPrimitive("missing")
            towers[0] = JsonObject(tower)
            root["towers"] = JsonArray(towers)
        }

        assertThrows(ContentValidationException::class.java) { parser.parse(broken) }
    }

    @Test
    fun rejectsPlotOnPath() {
        val broken = mutateFirstMap { map ->
            val plots = map.getValue("plots").jsonArray.toMutableList()
            plots[0] = JsonArray(listOf(JsonPrimitive(4), JsonPrimitive(1)))
            map["plots"] = JsonArray(plots)
        }

        assertThrows(ContentValidationException::class.java) { parser.parse(broken) }
    }

    @Test
    fun rejectsDiagonalPath() {
        val broken = mutateFirstMap { map ->
            val path = map.getValue("path").jsonArray.toMutableList()
            path[1] = JsonArray(listOf(JsonPrimitive(3), JsonPrimitive(2)))
            map["path"] = JsonArray(path)
        }

        assertThrows(ContentValidationException::class.java) { parser.parse(broken) }
    }

    @Test
    fun rejectsUnknownSpawnerEnemy() {
        val broken = mutateRoot { root ->
            val enemies = root.getValue("enemies").jsonArray.toMutableList()
            val index = enemies.indexOfFirst { it.jsonObject.getValue("id").jsonPrimitive.content == "devourer" }
            val enemy = enemies[index].jsonObject.toMutableMap()
            val parameters = enemy.getValue("parameters").jsonObject.toMutableMap()
            parameters["spawnEnemy"] = JsonPrimitive("missing")
            enemy["parameters"] = JsonObject(parameters)
            enemies[index] = JsonObject(enemy)
            root["enemies"] = JsonArray(enemies)
        }

        assertThrows(ContentValidationException::class.java) { parser.parse(broken) }
    }

    @Test
    fun rejectsIncompleteWaveSet() {
        val broken = mutateFirstMap { map ->
            val waves = map.getValue("waves").jsonArray.toMutableList()
            waves.removeAt(waves.lastIndex)
            map["waves"] = JsonArray(waves)
        }

        assertThrows(ContentValidationException::class.java) { parser.parse(broken) }
    }

    private fun mutateRoot(transform: (MutableMap<String, JsonElement>) -> Unit): String {
        val root = Json.parseToJsonElement(source).jsonObject.toMutableMap()
        transform(root)
        return JsonObject(root).toString()
    }

    private fun mutateFirstMap(transform: (MutableMap<String, JsonElement>) -> Unit): String =
        mutateRoot { root ->
            val maps = root.getValue("maps").jsonArray.toMutableList()
            val map = maps[0].jsonObject.toMutableMap()
            transform(map)
            maps[0] = JsonObject(map)
            root["maps"] = JsonArray(maps)
        }
}
