package com.damessner.tower.core.engine

import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.TargetingMode

enum class MatchStatus { READY, RUNNING, PAUSED, WON, LOST }

data class GamePosition(val x: Double, val y: Double)

enum class DamageOverTimeType { BURN, POISON }

data class DamageOverTimeState(
    val type: DamageOverTimeType,
    val ticksRemaining: Int,
    val tickAccumulator: Double,
    val damagePerTick: Double,
    val sourceTowerId: Long,
)

data class EnemyState(
    val id: Long,
    val definitionId: String,
    val health: Double,
    val maxHealth: Double,
    val distance: Double,
    val armor: Double,
    val bounty: Int,
    val leakDamage: Int,
    val slowFactor: Double = 1.0,
    val slowUntil: Double = 0.0,
    val damageOverTime: List<DamageOverTimeState> = emptyList(),
    val burrowUntil: Double = 0.0,
    val nextBurrowAt: Double = 0.0,
    val freezeUntil: Double = 0.0,
    val slowResistance: Double = 0.0,
    val evasion: Double = 0.0,
    val shield: Double = 0.0,
    val maxShield: Double = 0.0,
    val nextBlinkAt: Double = 0.0,
    val nextSpawnAt: Double = 0.0,
)

data class TowerState(
    val id: Long,
    val definitionId: String,
    val cell: Cell,
    val level: Int,
    val investment: Int,
    val targeting: TargetingMode,
    val cooldownRemaining: Double = 0.0,
    val damageDealt: Double = 0.0,
    val kills: Int = 0,
)

data class SpawnEntry(
    val enemyId: String,
    val time: Double,
    val order: Int,
)

enum class VisualEffectType {
    PROJECTILE,
    METEOR,
    SPLASH,
    CHAIN,
    BEAM,
    FREEZE,
    GRAVITY,
    TIME_BUBBLE,
    SLOW,
    BURN,
    POISON,
    HIT,
    SHIELD_HIT,
    DEATH,
    EVADE,
    BLINK,
    SPAWN,
    LEAK,
}

data class VisualEffect(
    val id: Long,
    val type: VisualEffectType,
    val start: GamePosition,
    val end: GamePosition,
    val startedAt: Double,
    val duration: Double,
    val radius: Double = 0.0,
    val towerId: Long? = null,
    val enemyId: Long? = null,
)

data class GameState(
    val mapId: String,
    val status: MatchStatus,
    val lives: Int,
    val gold: Int,
    val currentWave: Int,
    val waveActive: Boolean,
    val speed: Int,
    val elapsedSeconds: Double,
    val waveSeconds: Double,
    val enemies: List<EnemyState>,
    val towers: List<TowerState>,
    val spawnQueue: List<SpawnEntry>,
    val spawnCursor: Int,
    val nextEnemyId: Long,
    val nextTowerId: Long,
    val visualEffects: List<VisualEffect> = emptyList(),
    val nextVisualEffectId: Long = 1L,
)
