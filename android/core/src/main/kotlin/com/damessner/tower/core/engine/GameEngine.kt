package com.damessner.tower.core.engine

import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.EnemyBehavior
import com.damessner.tower.core.model.EnemyDefinition
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.model.TargetingMode
import com.damessner.tower.core.model.TowerBehavior
import com.damessner.tower.core.model.TowerDefinition
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.min
import kotlin.math.sqrt
import kotlin.random.Random

class GameEngine(
    private val content: GameContent,
    mapId: String,
    initialSpeed: Int = 1,
) {
    private val map = content.maps.first { it.id == mapId }
    val pathGeometry = PathGeometry(map.path)
    val totalWaves: Int = map.waves.size
    private val clock = SimulationClock()

    var state = GameState(
        mapId = mapId,
        status = MatchStatus.READY,
        lives = map.startingLives ?: content.settings.startingLives,
        gold = map.startingGold ?: content.settings.startingGold,
        currentWave = 0,
        waveActive = false,
        speed = initialSpeed,
        elapsedSeconds = 0.0,
        waveSeconds = 0.0,
        enemies = emptyList(),
        towers = emptyList(),
        spawnQueue = emptyList(),
        spawnCursor = 0,
        nextEnemyId = 1L,
        nextTowerId = 1L,
    )
        private set

    init {
        require(initialSpeed in 1..3) { "Speed must be between 1 and 3" }
    }

    fun placeTower(definitionId: String, cell: Cell): Boolean {
        if (state.status == MatchStatus.WON || state.status == MatchStatus.LOST) return false
        val definition = content.towers.firstOrNull { it.id == definitionId } ?: return false
        if (cell !in map.plots || state.towers.any { it.cell == cell }) return false
        if (state.gold < definition.cost) return false
        val tower = TowerState(
            id = state.nextTowerId,
            definitionId = definitionId,
            cell = cell,
            level = 1,
            investment = definition.cost,
            targeting = definition.targeting,
        )
        state = state.copy(
            gold = state.gold - definition.cost,
            towers = state.towers + tower,
            nextTowerId = state.nextTowerId + 1,
        )
        return true
    }

    fun upgradeTower(towerId: Long): Boolean {
        if (state.status == MatchStatus.WON || state.status == MatchStatus.LOST) return false
        val tower = state.towers.firstOrNull { it.id == towerId } ?: return false
        val definition = towerDefinition(tower.definitionId)
        if (tower.level >= content.settings.maxTowerLevel) return false
        val cost = TowerRules.upgradeCost(definition, tower.level) ?: return false
        if (state.gold < cost) return false
        state = state.copy(
            gold = state.gold - cost,
            towers = state.towers.map {
                if (it.id == towerId) it.copy(level = it.level + 1, investment = it.investment + cost) else it
            },
        )
        return true
    }

    fun sellTower(towerId: Long): Boolean {
        val tower = state.towers.firstOrNull { it.id == towerId } ?: return false
        val refund = TowerRules.sellValue(tower.investment, content.settings.sellRefund)
        state = state.copy(
            gold = state.gold + refund,
            towers = state.towers.filterNot { it.id == towerId },
        )
        return true
    }

    fun setTargeting(towerId: Long, targeting: TargetingMode): Boolean {
        if (state.towers.none { it.id == towerId }) return false
        state = state.copy(
            towers = state.towers.map { if (it.id == towerId) it.copy(targeting = targeting) else it },
        )
        return true
    }

    fun startWave(): Boolean {
        if (state.status != MatchStatus.READY || state.currentWave >= map.waves.size) return false
        val wave = map.waves[state.currentWave]
        val queue = wave.groups.flatMapIndexed { groupIndex, group ->
            (0 until group.count).map { index ->
                SpawnEntry(
                    enemyId = group.enemy,
                    time = group.delay + index * group.interval,
                    order = groupIndex * 100_000 + index,
                )
            }
        }.sortedWith(compareBy<SpawnEntry> { it.time }.thenBy { it.order })
        state = state.copy(
            status = MatchStatus.RUNNING,
            currentWave = state.currentWave + 1,
            waveActive = true,
            waveSeconds = 0.0,
            spawnQueue = queue,
            spawnCursor = 0,
            visualEffects = emptyList(),
        )
        return true
    }

    fun togglePause() {
        state = when (state.status) {
            MatchStatus.RUNNING -> state.copy(status = MatchStatus.PAUSED)
            MatchStatus.PAUSED -> state.copy(status = MatchStatus.RUNNING)
            else -> state
        }
    }

    fun setSpeed(speed: Int) {
        require(speed in 1..3) { "Speed must be between 1 and 3" }
        state = state.copy(speed = speed)
    }

    fun advance(frameSeconds: Double) {
        if (state.status != MatchStatus.RUNNING) return
        val frames = clock.advance(frameSeconds)
        for (frame in 0 until frames) {
            if (state.status != MatchStatus.RUNNING) break
            val speed = state.speed
            for (step in 0 until speed) {
                if (state.status != MatchStatus.RUNNING) break
                tick(FIXED_STEP_SECONDS)
            }
        }
    }

    fun advanceSimulation(seconds: Double) {
        require(seconds >= 0.0 && seconds.isFinite()) { "Invalid simulation duration" }
        val steps = (seconds / FIXED_STEP_SECONDS).toInt()
        for (step in 0 until steps) {
            if (state.status != MatchStatus.RUNNING) break
            tick(FIXED_STEP_SECONDS)
        }
    }

    fun towerDefinition(definitionId: String): TowerDefinition =
        content.towers.first { it.id == definitionId }

    fun enemyDefinition(definitionId: String): EnemyDefinition =
        content.enemies.first { it.id == definitionId }

    fun statsFor(tower: TowerState): TowerStats =
        TowerRules.stats(towerDefinition(tower.definitionId), tower.level)

    fun upgradeCostFor(towerId: Long): Int? {
        val tower = state.towers.firstOrNull { it.id == towerId } ?: return null
        return TowerRules.upgradeCost(towerDefinition(tower.definitionId), tower.level)
    }

    fun sellValueFor(towerId: Long): Int? {
        val tower = state.towers.firstOrNull { it.id == towerId } ?: return null
        return TowerRules.sellValue(tower.investment, content.settings.sellRefund)
    }

    fun positionOf(enemy: EnemyState): GamePosition = pathGeometry.positionAt(enemy.distance)

    private fun emitVisualEffect(
        type: VisualEffectType,
        start: GamePosition,
        end: GamePosition = start,
        duration: Double = 0.25,
        delay: Double = 0.0,
        radius: Double = 0.0,
        towerId: Long? = null,
        enemyId: Long? = null,
    ) {
        val effect = VisualEffect(
            id = state.nextVisualEffectId,
            type = type,
            start = start,
            end = end,
            startedAt = state.elapsedSeconds + delay,
            duration = duration,
            radius = radius,
            towerId = towerId,
            enemyId = enemyId,
        )
        state = state.copy(
            visualEffects = state.visualEffects + effect,
            nextVisualEffectId = state.nextVisualEffectId + 1,
        )
    }

    private fun tick(deltaSeconds: Double) {
        val elapsed = state.elapsedSeconds + deltaSeconds
        state = state.copy(
            elapsedSeconds = elapsed,
            waveSeconds = state.waveSeconds + deltaSeconds,
            visualEffects = state.visualEffects.filter { elapsed < it.startedAt + it.duration },
        )
        spawnDueEnemies()
        updateBurrow()
        updateBlink()
        moveEnemies(deltaSeconds)
        if (state.status == MatchStatus.LOST) return
        fireTowers(deltaSeconds)
        spawnFromDevourers()
        completeWaveIfReady()
    }

    private fun createEnemy(
        definition: EnemyDefinition,
        id: Long,
        distance: Double = 0.0,
    ): EnemyState {
        val shield = definition.parameters.doubleParameter("shield", 0.0)
        return EnemyState(
            id = id,
            definitionId = definition.id,
            health = definition.health,
            maxHealth = definition.health,
            distance = distance,
            armor = definition.parameters.doubleParameter("armor", 0.0),
            bounty = definition.bounty,
            leakDamage = definition.leakDamage,
            nextBurrowAt = state.elapsedSeconds + definition.parameters.doubleParameter("burrowInterval", 0.0),
            slowResistance = definition.parameters.doubleParameter("slowResistance", 0.0),
            evasion = definition.parameters.doubleParameter("evasion", 0.0),
            shield = shield,
            maxShield = shield,
            nextBlinkAt = state.elapsedSeconds + definition.parameters.doubleParameter("blinkInterval", 0.0),
            nextSpawnAt = state.elapsedSeconds + definition.parameters.doubleParameter("spawnInterval", 0.0),
        )
    }

    private fun spawnDueEnemies() {
        var cursor = state.spawnCursor
        var nextEnemyId = state.nextEnemyId
        val enemies = state.enemies.toMutableList()
        while (cursor < state.spawnQueue.size && state.spawnQueue[cursor].time <= state.waveSeconds + EPSILON) {
            val spawn = state.spawnQueue[cursor]
            val enemy = createEnemy(enemyDefinition(spawn.enemyId), nextEnemyId)
            enemies += enemy
            emitVisualEffect(
                type = VisualEffectType.SPAWN,
                start = pathGeometry.positionAt(enemy.distance),
                duration = 0.45,
                radius = 0.45,
                enemyId = enemy.id,
            )
            nextEnemyId += 1
            cursor += 1
        }
        state = state.copy(
            enemies = enemies,
            spawnCursor = cursor,
            nextEnemyId = nextEnemyId,
        )
    }

    private fun updateBurrow() {
        state = state.copy(
            enemies = state.enemies.map { enemy ->
                val definition = enemyDefinition(enemy.definitionId)
                val interval = definition.parameters.doubleParameter("burrowInterval", 0.0)
                val duration = definition.parameters.doubleParameter("burrowDuration", 0.0)
                val startsBurrow = interval > 0.0 && duration > 0.0 &&
                    state.elapsedSeconds >= enemy.nextBurrowAt &&
                    state.elapsedSeconds >= enemy.burrowUntil
                if (startsBurrow) {
                    enemy.copy(
                        burrowUntil = state.elapsedSeconds + duration,
                        nextBurrowAt = enemy.nextBurrowAt + interval,
                    )
                } else {
                    enemy
                }
            },
        )
    }

    private fun updateBlink() {
        val blinks = mutableListOf<Triple<Long, GamePosition, GamePosition>>()
        state = state.copy(
            enemies = state.enemies.map { enemy ->
                val definition = enemyDefinition(enemy.definitionId)
                val interval = definition.parameters.doubleParameter("blinkInterval", 0.0)
                val blinkCells = definition.parameters.doubleParameter("blinkCells", 0.0).coerceIn(0.0, 1.0)
                if (interval <= 0.0 || blinkCells <= 0.0 || state.elapsedSeconds < enemy.freezeUntil ||
                    state.elapsedSeconds + EPSILON < enemy.nextBlinkAt
                ) {
                    enemy
                } else {
                    val start = pathGeometry.positionAt(enemy.distance)
                    val distance = min(pathGeometry.totalLength, enemy.distance + blinkCells)
                    blinks += Triple(enemy.id, start, pathGeometry.positionAt(distance))
                    enemy.copy(
                        distance = distance,
                        nextBlinkAt = state.elapsedSeconds + interval,
                    )
                }
            },
        )
        blinks.forEach { (enemyId, start, end) ->
            emitVisualEffect(
                type = VisualEffectType.BLINK,
                start = start,
                end = end,
                duration = 0.35,
                radius = 0.4,
                enemyId = enemyId,
            )
        }
    }

    private fun speedAuraBonus(enemy: EnemyState): Double {
        val position = pathGeometry.positionAt(enemy.distance)
        return state.enemies
            .filter { it.id != enemy.id }
            .map { source ->
                val definition = enemyDefinition(source.definitionId)
                if (EnemyBehavior.SPEED_AURA !in definition.behaviors) return@map 0.0
                val radius = definition.parameters.doubleParameter("auraRadius", 2.0)
                val distance = position.distanceTo(pathGeometry.positionAt(source.distance))
                if (distance <= radius) definition.parameters.doubleParameter("speedBonus", 0.0) else 0.0
            }
            .maxOrNull() ?: 0.0
    }

    private fun moveEnemies(deltaSeconds: Double) {
        var lives = state.lives
        val leaks = mutableListOf<Pair<Long, GamePosition>>()
        val moved = state.enemies.mapNotNull { enemy ->
            val definition = enemyDefinition(enemy.definitionId)
            val slowActive = state.elapsedSeconds < enemy.slowUntil
            val slowFactor = if (slowActive) enemy.slowFactor else 1.0
            val frozen = state.elapsedSeconds < enemy.freezeUntil
            val auraBonus = speedAuraBonus(enemy)
            val distance = if (frozen) {
                enemy.distance
            } else {
                enemy.distance + definition.speed * slowFactor * (1.0 + auraBonus) * deltaSeconds
            }
            if (distance >= pathGeometry.totalLength) {
                lives -= enemy.leakDamage
                leaks += enemy.id to pathGeometry.positionAt(pathGeometry.totalLength)
                null
            } else {
                enemy.copy(
                    distance = distance,
                    slowFactor = slowFactor,
                    slowUntil = if (slowActive) enemy.slowUntil else 0.0,
                    freezeUntil = if (frozen) enemy.freezeUntil else 0.0,
                )
            }
        }
        state = state.copy(enemies = moved, lives = lives)
        leaks.forEach { (enemyId, position) ->
            emitVisualEffect(
                type = VisualEffectType.LEAK,
                start = position,
                duration = 0.5,
                radius = 0.5,
                enemyId = enemyId,
            )
        }
        if (lives <= 0) {
            state = state.copy(lives = 0, status = MatchStatus.LOST, waveActive = false)
        }
    }

    private fun fireTowers(deltaSeconds: Double) {
        val enemies = state.enemies.toMutableList()
        val towers = state.towers.toMutableList()
        val visualEffects = state.visualEffects.toMutableList()
        var nextVisualEffectId = state.nextVisualEffectId
        var gold = state.gold

        fun emitEffect(
            type: VisualEffectType,
            start: GamePosition,
            end: GamePosition = start,
            duration: Double = 0.25,
            delay: Double = 0.0,
            radius: Double = 0.0,
            towerId: Long? = null,
            enemyId: Long? = null,
        ) {
            visualEffects += VisualEffect(
                id = nextVisualEffectId,
                type = type,
                start = start,
                end = end,
                startedAt = state.elapsedSeconds + delay,
                duration = duration,
                radius = radius,
                towerId = towerId,
                enemyId = enemyId,
            )
            nextVisualEffectId += 1
        }

        fun towerPosition(tower: TowerState): GamePosition =
            GamePosition(tower.cell.x.toDouble(), tower.cell.y.toDouble())

        for (index in towers.indices) {
            val tower = towers[index]
            towers[index] = tower.copy(
                cooldownRemaining = (tower.cooldownRemaining - deltaSeconds).coerceAtLeast(0.0),
            )
        }

        fun isEvaded(enemy: EnemyState, towerId: Long): Boolean {
            if (enemy.evasion <= 0.0) return false
            if (enemy.evasion >= 1.0) return true
            val tick = (state.elapsedSeconds / FIXED_STEP_SECONDS).toLong()
            val seed = (enemy.id * 1_000_003L) xor (towerId * 10_007L) xor tick
            return Random(seed).nextDouble() < enemy.evasion
        }

        fun dealDamage(
            enemyId: Long,
            rawDamage: Double,
            towerId: Long,
            allowEvasion: Boolean = true,
            visual: Boolean = true,
        ) {
            val enemyIndex = enemies.indexOfFirst { it.id == enemyId }
            if (enemyIndex < 0) return
            val enemy = enemies[enemyIndex]
            val position = pathGeometry.positionAt(enemy.distance)
            if (allowEvasion && isEvaded(enemy, towerId)) {
                if (visual) {
                    emitEffect(
                        type = VisualEffectType.EVADE,
                        start = position,
                        duration = 0.3,
                        radius = 0.25,
                        towerId = towerId,
                        enemyId = enemyId,
                    )
                }
                return
            }
            val shieldDamage = min(rawDamage, enemy.shield)
            val remainingDamage = rawDamage - shieldDamage
            val healthDamage = if (remainingDamage <= 0.0) {
                0.0
            } else {
                (remainingDamage - enemy.armor).coerceAtLeast(1.0).coerceAtMost(enemy.health)
            }
            val damage = shieldDamage + healthDamage
            val towerIndex = towers.indexOfFirst { it.id == towerId }
            towers[towerIndex] = towers[towerIndex].copy(
                damageDealt = towers[towerIndex].damageDealt + damage,
            )
            val remainingHealth = enemy.health - healthDamage
            if (remainingHealth <= 0.0) {
                enemies.removeAt(enemyIndex)
                gold += enemy.bounty
                towers[towerIndex] = towers[towerIndex].copy(kills = towers[towerIndex].kills + 1)
                if (visual) {
                    emitEffect(
                        type = VisualEffectType.DEATH,
                        start = position,
                        duration = 0.45,
                        radius = 0.45,
                        towerId = towerId,
                        enemyId = enemyId,
                    )
                }
            } else {
                enemies[enemyIndex] = enemy.copy(
                    health = remainingHealth,
                    shield = enemy.shield - shieldDamage,
                )
                if (visual) {
                    emitEffect(
                        type = if (shieldDamage > 0.0 && healthDamage == 0.0) {
                            VisualEffectType.SHIELD_HIT
                        } else {
                            VisualEffectType.HIT
                        },
                        start = position,
                        duration = if (shieldDamage > 0.0) 0.25 else 0.18,
                        radius = if (shieldDamage > 0.0) 0.3 else 0.2,
                        towerId = towerId,
                        enemyId = enemyId,
                    )
                }
            }
        }

        fun tickDamageOverTime(deltaSeconds: Double) {
            val enemyIds = enemies.map { it.id }
            for (enemyId in enemyIds) {
                val enemyIndex = enemies.indexOfFirst { it.id == enemyId }
                if (enemyIndex < 0) continue
                val enemy = enemies[enemyIndex]
                if (enemy.damageOverTime.isEmpty()) continue
                val updatedEffects = enemy.damageOverTime.mapNotNull { effect ->
                    val accumulator = effect.tickAccumulator + deltaSeconds
                    val due = (accumulator / DAMAGE_TICK_SECONDS).toInt()
                    if (due == 0) return@mapNotNull effect.copy(tickAccumulator = accumulator)
                    val ticksToApply = min(due, effect.ticksRemaining)
                    repeat(ticksToApply) {
                        dealDamage(
                            enemyId,
                            effect.damagePerTick,
                            effect.sourceTowerId,
                            allowEvasion = false,
                            visual = false,
                        )
                    }
                    val remaining = effect.ticksRemaining - ticksToApply
                    val remainder = accumulator - ticksToApply * DAMAGE_TICK_SECONDS
                    if (remaining <= 0 || enemies.none { it.id == enemyId }) {
                        null
                    } else {
                        effect.copy(ticksRemaining = remaining, tickAccumulator = remainder)
                    }
                }
                val currentIndex = enemies.indexOfFirst { it.id == enemyId }
                if (currentIndex >= 0) {
                    enemies[currentIndex] = enemies[currentIndex].copy(damageOverTime = updatedEffects)
                }
            }
        }

        fun applyDamageOverTime(
            enemyId: Long,
            type: DamageOverTimeType,
            definition: TowerDefinition,
            stats: TowerStats,
            towerId: Long,
        ) {
            val index = enemies.indexOfFirst { it.id == enemyId }
            if (index < 0) return
            val prefix = if (type == DamageOverTimeType.BURN) "burn" else "poison"
            val totalDamage = definition.parameters.doubleParameter("${prefix}Damage", 0.0) * stats.potency
            val duration = definition.parameters.doubleParameter("${prefix}Duration", 0.0) * stats.potency
            if (totalDamage <= 0.0 || duration <= 0.0) return
            val ticks = maxOf(1, ceil(duration / DAMAGE_TICK_SECONDS).toInt())
            val effect = DamageOverTimeState(
                type = type,
                ticksRemaining = ticks,
                tickAccumulator = 0.0,
                damagePerTick = totalDamage / ticks,
                sourceTowerId = towerId,
            )
            val enemy = enemies[index]
            val existingAccumulator = enemy.damageOverTime.firstOrNull { it.type == type }?.tickAccumulator ?: 0.0
            enemies[index] = enemy.copy(
                damageOverTime = enemy.damageOverTime.filterNot { it.type == type } +
                    effect.copy(tickAccumulator = existingAccumulator),
            )
            emitEffect(
                type = if (type == DamageOverTimeType.BURN) VisualEffectType.BURN else VisualEffectType.POISON,
                start = pathGeometry.positionAt(enemy.distance),
                duration = 0.45,
                radius = 0.35,
                towerId = towerId,
                enemyId = enemyId,
            )
        }

        fun isTargetable(enemy: EnemyState): Boolean = state.elapsedSeconds >= enemy.burrowUntil

        tickDamageOverTime(deltaSeconds)

        fun distanceToTower(tower: TowerState, enemy: EnemyState): Double =
            GamePosition(tower.cell.x.toDouble(), tower.cell.y.toDouble())
                .distanceTo(pathGeometry.positionAt(enemy.distance))

        fun findTarget(tower: TowerState, range: Double): EnemyState? {
            val candidates = enemies.filter { isTargetable(it) && distanceToTower(tower, it) <= range }
            return when (tower.targeting) {
                TargetingMode.FIRST -> candidates.maxWithOrNull(
                    compareBy<EnemyState> { it.distance }.thenBy { it.id },
                )
                TargetingMode.LAST -> candidates.minWithOrNull(
                    compareBy<EnemyState> { it.distance }.thenBy { it.id },
                )
                TargetingMode.STRONGEST -> candidates.maxWithOrNull(
                    compareBy<EnemyState> { it.health }.thenBy { it.distance },
                )
                TargetingMode.WEAKEST -> candidates.minWithOrNull(
                    compareBy<EnemyState> { it.health }.thenBy { it.distance },
                )
                TargetingMode.CLOSEST -> candidates.minWithOrNull(
                    compareBy<EnemyState> { distanceToTower(tower, it) }.thenBy { it.id },
                )
            }
        }

        fun applySlow(enemyId: Long, definition: TowerDefinition, stats: TowerStats) {
            val index = enemies.indexOfFirst { it.id == enemyId }
            if (index < 0) return
            val enemy = enemies[index]
            val factor = definition.parameters.doubleParameter("slowFactor", 0.5)
            val resistedFactor = 1.0 - (1.0 - factor) * (1.0 - enemy.slowResistance)
            val duration = definition.parameters.doubleParameter("duration", 2.0) *
                stats.potency * (1.0 - enemy.slowResistance)
            val currentFactor = if (state.elapsedSeconds < enemy.slowUntil) enemy.slowFactor else 1.0
            enemies[index] = enemy.copy(
                slowFactor = min(currentFactor, resistedFactor),
                slowUntil = maxOf(enemy.slowUntil, state.elapsedSeconds + duration),
            )
        }

        fun applyFreeze(center: GamePosition, definition: TowerDefinition, stats: TowerStats) {
            val radius = definition.parameters.doubleParameter("radius", 1.0) * stats.effectScale
            val baseDuration = definition.parameters.doubleParameter("freezeDuration", 1.0) * stats.potency
            enemies.forEachIndexed { index, enemy ->
                if (isTargetable(enemy) && pathGeometry.positionAt(enemy.distance).distanceTo(center) <= radius) {
                    val duration = baseDuration * (1.0 - enemy.slowResistance)
                    enemies[index] = enemy.copy(
                        freezeUntil = maxOf(enemy.freezeUntil, state.elapsedSeconds + duration),
                    )
                }
            }
        }

        fun dealBeamDamage(tower: TowerState, target: EnemyState, definition: TowerDefinition, stats: TowerStats) {
            val start = GamePosition(tower.cell.x.toDouble(), tower.cell.y.toDouble())
            val targetPosition = pathGeometry.positionAt(target.distance)
            val dx = targetPosition.x - start.x
            val dy = targetPosition.y - start.y
            val length = sqrt(dx * dx + dy * dy)
            if (length == 0.0) return
            val directionX = dx / length
            val directionY = dy / length
            val width = definition.parameters.doubleParameter("beamWidth", 0.35) * stats.effectScale
            val targets = enemies.filter { isTargetable(it) }.mapNotNull { enemy ->
                val position = pathGeometry.positionAt(enemy.distance)
                val relativeX = position.x - start.x
                val relativeY = position.y - start.y
                val projection = relativeX * directionX + relativeY * directionY
                val perpendicular = abs(relativeX * directionY - relativeY * directionX)
                if (projection >= 0.0 && projection <= stats.range && perpendicular <= width) {
                    enemy.id to projection
                } else {
                    null
                }
            }.sortedBy { it.second }.map { it.first }
            emitEffect(
                type = VisualEffectType.BEAM,
                start = start,
                end = GamePosition(
                    start.x + directionX * stats.range,
                    start.y + directionY * stats.range,
                ),
                duration = 0.22,
                radius = width,
                towerId = tower.id,
                enemyId = target.id,
            )
            targets.forEach { dealDamage(it, stats.damage, tower.id) }
        }

        for (index in towers.indices) {
            val tower = towers[index]
            if (tower.cooldownRemaining > 0.0) continue
            val definition = towerDefinition(tower.definitionId)
            val stats = TowerRules.stats(definition, tower.level)
            val target = findTarget(tower, stats.range) ?: continue

            when (definition.behavior) {
                TowerBehavior.SINGLE_TARGET, TowerBehavior.AUTONOMOUS -> {
                    emitEffect(
                        type = VisualEffectType.PROJECTILE,
                        start = towerPosition(tower),
                        end = pathGeometry.positionAt(target.distance),
                        duration = 0.18,
                        towerId = tower.id,
                        enemyId = target.id,
                    )
                    dealDamage(target.id, stats.damage, tower.id)
                }
                TowerBehavior.SPLASH, TowerBehavior.METEOR -> {
                    val center = pathGeometry.positionAt(target.distance)
                    val radius = definition.parameters.doubleParameter("splashRadius", 0.8) * stats.effectScale
                    val meteor = definition.behavior == TowerBehavior.METEOR
                    emitEffect(
                        type = if (meteor) VisualEffectType.METEOR else VisualEffectType.PROJECTILE,
                        start = towerPosition(tower),
                        end = center,
                        duration = if (meteor) 0.32 else 0.2,
                        towerId = tower.id,
                        enemyId = target.id,
                    )
                    emitEffect(
                        type = VisualEffectType.SPLASH,
                        start = center,
                        duration = 0.38,
                        delay = if (meteor) 0.24 else 0.12,
                        radius = radius,
                        towerId = tower.id,
                        enemyId = target.id,
                    )
                    val targets = enemies.filter {
                        isTargetable(it) && pathGeometry.positionAt(it.distance).distanceTo(center) <= radius
                    }.map { it.id }
                    targets.forEach { dealDamage(it, stats.damage, tower.id) }
                }
                TowerBehavior.GRAVITY -> {
                    emitEffect(
                        type = VisualEffectType.GRAVITY,
                        start = towerPosition(tower),
                        duration = 0.55,
                        radius = stats.range,
                        towerId = tower.id,
                        enemyId = target.id,
                    )
                    dealDamage(target.id, stats.damage, tower.id)
                    val pullCells = definition.parameters.doubleParameter("pullCells", 0.5).coerceIn(0.0, 0.5)
                    for (enemyIndex in enemies.indices) {
                        val enemy = enemies[enemyIndex]
                        if (isTargetable(enemy) && distanceToTower(tower, enemy) <= stats.range) {
                            enemies[enemyIndex] = enemy.copy(
                                distance = (enemy.distance - pullCells).coerceAtLeast(0.0),
                            )
                        }
                    }
                }
                TowerBehavior.SLOW -> {
                    val position = pathGeometry.positionAt(target.distance)
                    emitEffect(
                        type = VisualEffectType.PROJECTILE,
                        start = towerPosition(tower),
                        end = position,
                        duration = 0.18,
                        towerId = tower.id,
                        enemyId = target.id,
                    )
                    emitEffect(
                        type = VisualEffectType.SLOW,
                        start = position,
                        duration = 0.45,
                        delay = 0.08,
                        radius = 0.55,
                        towerId = tower.id,
                        enemyId = target.id,
                    )
                    dealDamage(target.id, stats.damage, tower.id)
                    applySlow(target.id, definition, stats)
                }
                TowerBehavior.TIME_BUBBLE -> {
                    emitEffect(
                        type = VisualEffectType.TIME_BUBBLE,
                        start = towerPosition(tower),
                        duration = 0.65,
                        radius = stats.range,
                        towerId = tower.id,
                        enemyId = target.id,
                    )
                    dealDamage(target.id, stats.damage, tower.id)
                    val targets = enemies.filter {
                        isTargetable(it) && distanceToTower(tower, it) <= stats.range
                    }.map { it.id }
                    targets.forEach { applySlow(it, definition, stats) }
                }
                TowerBehavior.FREEZE -> {
                    val center = pathGeometry.positionAt(target.distance)
                    emitEffect(
                        type = VisualEffectType.FREEZE,
                        start = center,
                        duration = 0.55,
                        radius = definition.parameters.doubleParameter("radius", 1.0) * stats.effectScale,
                        towerId = tower.id,
                        enemyId = target.id,
                    )
                    dealDamage(target.id, stats.damage, tower.id)
                    applyFreeze(center, definition, stats)
                }
                TowerBehavior.BEAM, TowerBehavior.PIERCE ->
                    dealBeamDamage(tower, target, definition, stats)
                TowerBehavior.BURN, TowerBehavior.POISON -> {
                    emitEffect(
                        type = VisualEffectType.PROJECTILE,
                        start = towerPosition(tower),
                        end = pathGeometry.positionAt(target.distance),
                        duration = 0.18,
                        towerId = tower.id,
                        enemyId = target.id,
                    )
                    dealDamage(target.id, stats.damage, tower.id)
                    applyDamageOverTime(
                        target.id,
                        if (definition.behavior == TowerBehavior.BURN) {
                            DamageOverTimeType.BURN
                        } else {
                            DamageOverTimeType.POISON
                        },
                        definition,
                        stats,
                        tower.id,
                    )
                }
                TowerBehavior.CHAIN -> {
                    val maxTargets = definition.parameters.intParameter("targets", 3) + tower.level - 1
                    val chainRadius = definition.parameters.doubleParameter("chainRadius", 2.0) * stats.effectScale
                    val hit = mutableSetOf<Long>()
                    var current = target
                    var previousPosition = towerPosition(tower)
                    for (jump in 0 until maxTargets) {
                        if (jump > 0) {
                            val position = pathGeometry.positionAt(current.distance)
                            current = enemies.filter { it.id !in hit && isTargetable(it) }
                                .map { enemy -> enemy to position.distanceTo(pathGeometry.positionAt(enemy.distance)) }
                                .filter { it.second <= chainRadius }
                                .minWithOrNull(compareBy<Pair<EnemyState, Double>> { it.second }.thenBy { it.first.id })
                                ?.first ?: break
                        }
                        hit += current.id
                        val currentPosition = pathGeometry.positionAt(current.distance)
                        emitEffect(
                            type = VisualEffectType.CHAIN,
                            start = previousPosition,
                            end = currentPosition,
                            duration = 0.2,
                            towerId = tower.id,
                            enemyId = current.id,
                        )
                        dealDamage(current.id, stats.damage, tower.id)
                        previousPosition = currentPosition
                    }
                }
                else -> throw UnsupportedOperationException(
                    "${definition.behavior} is not part of the enabled game content",
                )
            }
            towers[index] = towers[index].copy(cooldownRemaining = definition.cooldown)
        }

        state = state.copy(
            enemies = enemies,
            towers = towers,
            gold = gold,
            visualEffects = visualEffects,
            nextVisualEffectId = nextVisualEffectId,
        )
    }

    private fun spawnFromDevourers() {
        val dueSources = state.enemies.filter { enemy ->
            val definition = enemyDefinition(enemy.definitionId)
            val interval = definition.parameters.doubleParameter("spawnInterval", 0.0)
            EnemyBehavior.SPAWNER in definition.behaviors && interval > 0.0 &&
                state.elapsedSeconds + EPSILON >= enemy.nextSpawnAt
        }
        if (dueSources.isEmpty()) return

        val dueSourceIds = dueSources.mapTo(mutableSetOf()) { it.id }
        val enemies = state.enemies.map { enemy ->
            if (enemy.id !in dueSourceIds) {
                enemy
            } else {
                val interval = enemyDefinition(enemy.definitionId).parameters.doubleParameter("spawnInterval", 0.0)
                enemy.copy(nextSpawnAt = state.elapsedSeconds + interval)
            }
        }.toMutableList()
        var nextEnemyId = state.nextEnemyId
        val spawned = mutableListOf<EnemyState>()

        dueSources.forEach { source ->
            val definition = enemyDefinition(source.definitionId)
            val childId = definition.parameters.stringParameter("spawnEnemy", "")
            if (childId.isEmpty()) return@forEach
            val childDefinition = enemyDefinition(childId)
            val count = definition.parameters.intParameter("spawnCount", 1).coerceAtLeast(0)
            repeat(count) {
                val child = createEnemy(childDefinition, nextEnemyId, source.distance)
                enemies += child
                spawned += child
                nextEnemyId += 1
            }
        }
        state = state.copy(enemies = enemies, nextEnemyId = nextEnemyId)
        spawned.forEach { child ->
            emitVisualEffect(
                type = VisualEffectType.SPAWN,
                start = pathGeometry.positionAt(child.distance),
                duration = 0.5,
                radius = 0.5,
                enemyId = child.id,
            )
        }
    }

    private fun completeWaveIfReady() {
        if (!state.waveActive || state.spawnCursor < state.spawnQueue.size || state.enemies.isNotEmpty()) return
        val bonus = content.settings.waveClearBase + content.settings.waveClearPerWave * state.currentWave
        val won = state.currentWave >= map.waves.size
        state = state.copy(
            gold = state.gold + bonus,
            waveActive = false,
            status = if (won) MatchStatus.WON else MatchStatus.READY,
            spawnQueue = emptyList(),
            spawnCursor = 0,
            waveSeconds = 0.0,
        )
    }

    private fun GamePosition.distanceTo(other: GamePosition): Double {
        val dx = x - other.x
        val dy = y - other.y
        return sqrt(dx * dx + dy * dy)
    }

    private companion object {
        const val FIXED_STEP_SECONDS = 1.0 / 60.0
        const val DAMAGE_TICK_SECONDS = 0.5
        const val EPSILON = 1e-9
    }
}
