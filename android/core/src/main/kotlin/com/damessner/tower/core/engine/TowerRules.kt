package com.damessner.tower.core.engine

import com.damessner.tower.core.model.TowerDefinition
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlin.math.floor

data class TowerStats(
    val damage: Double,
    val range: Double,
    val cooldown: Double,
    val potency: Double,
    val effectScale: Double,
)

object TowerRules {
    fun stats(definition: TowerDefinition, level: Int): TowerStats {
        require(level >= 1) { "Tower level must be positive" }
        val potency = 1.0 + 0.4 * (level - 1)
        val effectScale = 1.0 + 0.05 * (level - 1)
        return TowerStats(
            damage = definition.damage * potency,
            range = definition.range * effectScale,
            cooldown = definition.cooldown,
            potency = potency,
            effectScale = effectScale,
        )
    }

    fun upgradeCost(definition: TowerDefinition, currentLevel: Int): Int? =
        definition.upgradeCosts.getOrNull(currentLevel - 1)

    fun sellValue(investment: Int, refund: Double): Int = floor(investment * refund).toInt()
}

fun JsonObject.doubleParameter(name: String, default: Double): Double =
    (this[name] as? JsonPrimitive)?.doubleOrNull ?: default

fun JsonObject.intParameter(name: String, default: Int): Int =
    (this[name] as? JsonPrimitive)?.intOrNull ?: default

fun JsonObject.stringParameter(name: String, default: String): String =
    (this[name] as? JsonPrimitive)?.contentOrNull ?: default
