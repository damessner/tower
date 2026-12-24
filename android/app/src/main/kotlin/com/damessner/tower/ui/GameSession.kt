package com.damessner.tower.ui

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.damessner.tower.core.engine.GameEngine
import com.damessner.tower.core.engine.GameState
import com.damessner.tower.core.engine.MatchStatus
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.model.GameMap
import com.damessner.tower.core.model.TargetingMode
import com.damessner.tower.core.model.TowerDefinition
import com.damessner.tower.core.progress.Progression
import com.damessner.tower.core.progress.SaveData
import java.util.Locale

@Composable
fun GameSession(
    content: GameContent,
    save: SaveData,
    map: GameMap,
    onMatchCompleted: (String) -> Unit,
    onSpeedChanged: (Int) -> Unit,
) {
    var matchKey by rememberSaveable { mutableIntStateOf(0) }
    val engine = remember(map.id, matchKey) {
        GameEngine(content, map.id, initialSpeed = save.settings.gameSpeed)
    }
    var snapshot by remember(engine) { mutableStateOf(engine.state) }
    var selectedDefinitionId by rememberSaveable { mutableStateOf<String?>(null) }
    var selectedTowerId by rememberSaveable { mutableStateOf<Long?>(null) }
    var notice by rememberSaveable { mutableStateOf<String?>(null) }
    val availableTowers = remember(content, save) {
        Progression.availableTowers(content, save).filter { it.id in PlayableMaps.towerIds }
    }
    val nextMap = content.maps.firstOrNull { it.unlockAfter == map.id }
    val selectedTower = snapshot.towers.firstOrNull { it.id == selectedTowerId }
    val rangeOverlay = selectedTower?.let { tower ->
        RangeOverlay(
            cell = tower.cell,
            radius = engine.statsFor(tower).range,
            color = parseColor(engine.towerDefinition(tower.definitionId).color),
        )
    }
    val mapAccent = remember(map) { parseColor(map.theme.accent) }

    fun refresh() {
        snapshot = engine.state
    }

    LaunchedEffect(engine) {
        var previousFrame = 0L
        while (true) {
            withFrameNanos { frame ->
                if (previousFrame == 0L) previousFrame = frame
                val frameSeconds = (frame - previousFrame) / 1_000_000_000.0
                previousFrame = frame
                engine.advance(frameSeconds)
                refresh()
            }
        }
    }

    LaunchedEffect(snapshot.status, map.id, matchKey) {
        if (snapshot.status == MatchStatus.WON) onMatchCompleted(map.id)
    }

    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        BattleStatusBar(snapshot, engine.totalWaves)

        GameBoard(
            map = map,
            engine = engine,
            snapshot = snapshot,
            selectedTowerId = selectedTowerId,
            rangeOverlay = rangeOverlay,
            onCellTap = { cell ->
                val existing = snapshot.towers.firstOrNull { it.cell == cell }
                val definitionId = selectedDefinitionId
                if (existing != null) {
                    selectedTowerId = existing.id
                    selectedDefinitionId = null
                    notice = null
                } else if (definitionId == null) {
                    selectedTowerId = null
                } else if (engine.placeTower(definitionId, cell)) {
                    refresh()
                    selectedTowerId = engine.state.towers.first { it.cell == cell }.id
                    selectedDefinitionId = null
                    notice = null
                } else {
                    notice = "That plot is unavailable or you need more gold."
                }
            },
            onTowerTap = { towerId ->
                selectedTowerId = towerId
                selectedDefinitionId = null
                notice = null
            },
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 10f)
                .shadow(12.dp, RoundedCornerShape(18.dp))
                .clip(RoundedCornerShape(18.dp))
                .border(2.dp, mapAccent.copy(alpha = 0.52f), RoundedCornerShape(18.dp)),
        )

        if (notice != null) {
            NoticeBanner(notice!!)
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Button(
                modifier = Modifier.weight(1f).padding(vertical = 2.dp),
                enabled = snapshot.status == MatchStatus.READY && snapshot.currentWave < engine.totalWaves,
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                ),
                onClick = {
                    if (engine.startWave()) {
                        refresh()
                        notice = null
                    } else {
                        notice = "The next wave cannot start right now."
                    }
                },
            ) {
                Text(
                    text = if (snapshot.currentWave == 0) "START WAVE" else "NEXT WAVE",
                    style = MaterialTheme.typography.labelSmall,
                )
            }
            OutlinedButton(
                modifier = Modifier.weight(1f).padding(vertical = 2.dp),
                enabled = snapshot.status == MatchStatus.RUNNING || snapshot.status == MatchStatus.PAUSED,
                shape = RoundedCornerShape(12.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, mapAccent.copy(alpha = 0.65f)),
                onClick = {
                    engine.togglePause()
                    refresh()
                },
            ) {
                Text(
                    text = if (snapshot.status == MatchStatus.PAUSED) "RESUME" else "PAUSE",
                    style = MaterialTheme.typography.labelSmall,
                )
            }
        }

        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp),
            color = MaterialTheme.colorScheme.surface.copy(alpha = 0.88f),
            border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "SIMULATION SPEED",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.weight(1f),
                )
                (1..3).forEach { speed ->
                    FilterChip(
                        selected = snapshot.speed == speed,
                        onClick = {
                            engine.setSpeed(speed)
                            refresh()
                            onSpeedChanged(speed)
                        },
                        shape = RoundedCornerShape(9.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer,
                        ),
                        label = {
                            Text(
                                text = "${speed}×",
                                style = MaterialTheme.typography.labelSmall,
                            )
                        },
                    )
                }
            }
        }

        if (snapshot.status == MatchStatus.WON || snapshot.status == MatchStatus.LOST) {
            MatchResultCard(
                won = snapshot.status == MatchStatus.WON,
                message = if (snapshot.status == MatchStatus.WON) {
                    nextMap?.let { "Progress saved — ${it.name} is now available." }
                        ?: "Progress saved — every sector is secure."
                } else {
                    "The base reached zero lives. Restart to try another defense."
                },
                onRestart = {
                    matchKey += 1
                    selectedTowerId = null
                    selectedDefinitionId = null
                    notice = null
                },
            )
        }

        SectionTitle("TOWER ARSENAL  /  ${availableTowers.size}")
        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            items(availableTowers, key = { it.id }) { tower ->
                TowerPaletteItem(
                    tower = tower,
                    selected = tower.id == selectedDefinitionId,
                    onClick = {
                        selectedDefinitionId = if (selectedDefinitionId == tower.id) null else tower.id
                        selectedTowerId = null
                        notice = null
                    },
                )
            }
        }

        if (selectedTower == null) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surface.copy(alpha = 0.65f),
            ) {
                Text(
                    text = "Select a tower, then tap an illuminated plot. Tap a deployed tower to manage it.",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(12.dp),
                )
            }
        } else {
            SelectedTowerCard(
                engine = engine,
                tower = selectedTower,
                definition = engine.towerDefinition(selectedTower.definitionId),
                gold = snapshot.gold,
                onChanged = ::refresh,
                onSold = { selectedTowerId = null },
            )
        }

        Text(
            text = "DETERMINISTIC KOTLIN CORE  /  60 HZ FIXED STEPS",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

@Composable
private fun BattleStatusBar(snapshot: GameState, totalWaves: Int) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        StatusItem(
            label = "LIVES",
            value = snapshot.lives.toString(),
            color = Color(0xFFFB7185),
            modifier = Modifier.weight(1f),
        )
        StatusItem(
            label = "GOLD",
            value = snapshot.gold.toString(),
            color = Color(0xFFFBBF24),
            modifier = Modifier.weight(1f),
        )
        StatusItem(
            label = "WAVE",
            value = "${displayWave(snapshot, totalWaves)}/$totalWaves",
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.weight(1f),
        )
        StatusItem(
            label = "STATE",
            value = statusLabel(snapshot.status),
            color = if (snapshot.status == MatchStatus.LOST) Color(0xFFFB7185) else Color(0xFF4ADE80),
            modifier = Modifier.weight(1f),
        )
    }
}

@Composable
private fun StatusItem(label: String, value: String, color: Color, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.92f),
        border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 4.dp, vertical = 9.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 8.sp,
            )
            Text(
                text = value,
                color = color,
                fontWeight = FontWeight.Bold,
                fontSize = 16.sp,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun NoticeBanner(message: String) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.error.copy(alpha = 0.10f),
        border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.error.copy(alpha = 0.45f)),
    ) {
        Text(
            text = message,
            color = MaterialTheme.colorScheme.error,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.padding(12.dp),
        )
    }
}

@Composable
private fun MatchResultCard(won: Boolean, message: String, onRestart: () -> Unit) {
    val accent = if (won) Color(0xFF4ADE80) else MaterialTheme.colorScheme.error
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = accent.copy(alpha = 0.09f)),
        border = androidx.compose.foundation.BorderStroke(1.dp, accent.copy(alpha = 0.55f)),
        elevation = CardDefaults.cardElevation(6.dp),
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                text = if (won) "SECTOR SECURED" else "BASE DESTROYED",
                style = MaterialTheme.typography.titleLarge,
                color = accent,
            )
            Text(
                text = message,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodyMedium,
            )
            Button(
                onClick = onRestart,
                shape = RoundedCornerShape(11.dp),
                colors = ButtonDefaults.buttonColors(containerColor = accent),
            ) {
                Text(text = "RESTART MATCH", style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}

@Composable
private fun SelectedTowerCard(
    engine: GameEngine,
    tower: com.damessner.tower.core.engine.TowerState,
    definition: TowerDefinition,
    gold: Int,
    onChanged: () -> Unit,
    onSold: () -> Unit,
) {
    val stats = engine.statsFor(tower)
    val upgradeCost = engine.upgradeCostFor(tower.id)
    val sellValue = engine.sellValueFor(tower.id)
    val accent = remember(definition) { parseColor(definition.color) }
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(
            containerColor = lerp(MaterialTheme.colorScheme.surface, accent, 0.08f),
        ),
        border = androidx.compose.foundation.BorderStroke(1.dp, accent.copy(alpha = 0.52f)),
        elevation = CardDefaults.cardElevation(6.dp),
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(text = definition.name, style = MaterialTheme.typography.titleMedium)
                    Text(
                        text = "DEPLOYED UNIT  /  LEVEL ${tower.level}",
                        style = MaterialTheme.typography.labelSmall,
                        color = accent,
                    )
                }
                Surface(shape = CircleShape, color = accent.copy(alpha = 0.13f)) {
                    Text(
                        text = "LVL ${tower.level}",
                        style = MaterialTheme.typography.labelSmall,
                        color = accent,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TowerStat("DAMAGE", String.format(Locale.US, "%.0f", stats.damage), modifier = Modifier.weight(1f))
                TowerStat("RANGE", String.format(Locale.US, "%.1f", stats.range), modifier = Modifier.weight(1f))
                TowerStat("COOLDOWN", String.format(Locale.US, "%.1fs", stats.cooldown), modifier = Modifier.weight(1f))
            }

            Text(
                text = "${tower.kills} KILLS   /   ${tower.damageDealt.toInt()} DAMAGE DEALT",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(TargetingMode.entries.toList()) { targeting ->
                    FilterChip(
                        selected = tower.targeting == targeting,
                        onClick = {
                            engine.setTargeting(tower.id, targeting)
                            onChanged()
                        },
                        label = { Text(targetingLabel(targeting), fontSize = 11.sp) },
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    modifier = Modifier.weight(1f),
                    enabled = upgradeCost != null && gold >= upgradeCost,
                    shape = RoundedCornerShape(11.dp),
                    onClick = {
                        if (engine.upgradeTower(tower.id)) onChanged()
                    },
                ) {
                    Text(
                        text = if (upgradeCost == null) "MAX LEVEL" else "UPGRADE  /  $upgradeCost",
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
                OutlinedButton(
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(11.dp),
                    onClick = {
                        engine.sellTower(tower.id)
                        onSold()
                        onChanged()
                    },
                ) {
                    Text(
                        text = "SELL  /  +${sellValue ?: 0}",
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
            }
        }
    }
}

@Composable
private fun TowerStat(label: String, value: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.72f),
    ) {
        Column(
            modifier = Modifier.padding(vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 8.sp,
            )
            Text(text = value, fontWeight = FontWeight.Bold, fontSize = 15.sp)
        }
    }
}

private fun displayWave(state: GameState, totalWaves: Int): Int =
    if (state.waveActive) state.currentWave else (state.currentWave + 1).coerceAtMost(totalWaves)

private fun statusLabel(status: MatchStatus): String = when (status) {
    MatchStatus.READY -> "READY"
    MatchStatus.RUNNING -> "LIVE"
    MatchStatus.PAUSED -> "PAUSED"
    MatchStatus.WON -> "WON"
    MatchStatus.LOST -> "LOST"
}

private fun targetingLabel(targeting: TargetingMode): String = when (targeting) {
    TargetingMode.FIRST -> "First"
    TargetingMode.LAST -> "Last"
    TargetingMode.STRONGEST -> "Strong"
    TargetingMode.WEAKEST -> "Weak"
    TargetingMode.CLOSEST -> "Close"
}
