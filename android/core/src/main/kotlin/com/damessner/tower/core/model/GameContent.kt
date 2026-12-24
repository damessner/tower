package com.damessner.tower.core.model

import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonObject

@Serializable(with = CellSerializer::class)
data class Cell(val x: Int, val y: Int) {
    fun manhattanDistanceTo(other: Cell): Int =
        kotlin.math.abs(x - other.x) + kotlin.math.abs(y - other.y)
}

object CellSerializer : KSerializer<Cell> {
    private val delegate = ListSerializer(Int.serializer())

    override val descriptor: SerialDescriptor = delegate.descriptor

    override fun serialize(encoder: Encoder, value: Cell) {
        encoder.encodeSerializableValue(delegate, listOf(value.x, value.y))
    }

    override fun deserialize(decoder: Decoder): Cell {
        val values = decoder.decodeSerializableValue(delegate)
        require(values.size == 2) { "A cell must contain exactly two integers" }
        return Cell(values[0], values[1])
    }
}

@Serializable
data class GameContent(
    val version: Int,
    val settings: GameSettings,
    val maps: List<GameMap>,
    val towers: List<TowerDefinition>,
    val enemies: List<EnemyDefinition>,
)

@Serializable
data class GameSettings(
    val startingLives: Int,
    val startingGold: Int,
    val waveClearBase: Int,
    val waveClearPerWave: Int,
    val sellRefund: Double,
    val maxTowerLevel: Int,
)

@Serializable
data class GameMap(
    val id: String,
    val order: Int,
    val name: String,
    val description: String = "",
    val unlockAfter: String?,
    val path: List<Cell>,
    val plots: List<Cell>,
    val theme: MapTheme = MapTheme(),
    val waves: List<WaveDefinition>,
    val startingGold: Int? = null,
    val startingLives: Int? = null,
)

@Serializable
data class MapTheme(
    val field: String = "#0E1A13",
    val path: String = "#54452E",
    val accent: String = "#34D399",
)

@Serializable
data class WaveDefinition(
    val wave: Int,
    val groups: List<SpawnGroup>,
)

@Serializable
data class SpawnGroup(
    val enemy: String,
    val count: Int,
    val interval: Double,
    val delay: Double,
)

@Serializable
data class TowerDefinition(
    val id: String,
    val name: String,
    val color: String,
    val accent: String,
    val unlockMap: String,
    val cost: Int,
    val range: Double,
    val damage: Double,
    val cooldown: Double,
    val behavior: TowerBehavior,
    val targeting: TargetingMode,
    val upgradeCosts: List<Int>,
    val parameters: JsonObject = JsonObject(emptyMap()),
)

@Serializable
data class EnemyDefinition(
    val id: String,
    val name: String,
    val color: String,
    val accent: String,
    val introducedMap: String,
    val health: Double,
    val speed: Double,
    val bounty: Int,
    val leakDamage: Int,
    val behaviors: List<EnemyBehavior>,
    val parameters: JsonObject = JsonObject(emptyMap()),
)

@Serializable
enum class TowerBehavior {
    @SerialName("single_target") SINGLE_TARGET,
    @SerialName("splash") SPLASH,
    @SerialName("slow") SLOW,
    @SerialName("chain") CHAIN,
    @SerialName("burn") BURN,
    @SerialName("poison") POISON,
    @SerialName("freeze") FREEZE,
    @SerialName("beam") BEAM,
    @SerialName("autonomous") AUTONOMOUS,
    @SerialName("gravity") GRAVITY,
    @SerialName("pierce") PIERCE,
    @SerialName("meteor") METEOR,
    @SerialName("time_bubble") TIME_BUBBLE,
}

@Serializable
enum class TargetingMode {
    @SerialName("first") FIRST,
    @SerialName("last") LAST,
    @SerialName("strongest") STRONGEST,
    @SerialName("weakest") WEAKEST,
    @SerialName("closest") CLOSEST,
}

@Serializable
enum class EnemyBehavior {
    @SerialName("normal") NORMAL,
    @SerialName("armored") ARMORED,
    @SerialName("boss") BOSS,
    @SerialName("burrow") BURROW,
    @SerialName("slow_resistant") SLOW_RESISTANT,
    @SerialName("evasive") EVASIVE,
    @SerialName("speed_aura") SPEED_AURA,
    @SerialName("shielded") SHIELDED,
    @SerialName("blinking") BLINKING,
    @SerialName("spawner") SPAWNER,
}
