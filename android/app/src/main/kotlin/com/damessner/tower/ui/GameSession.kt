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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.damessner.tower.core.engine.GameEngine
import com.damessner.tower.core.engine.GameState
import com.damessner.tower.core.engine.MatchStatus
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.model.GameMap
import com.damessner.tower.core.model.TargetingMode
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

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            StatusItem("Lives", snapshot.lives.toString())
            StatusItem("Gold", snapshot.gold.toString())
            StatusItem("Wave", "${displayWave(snapshot, engine.totalWaves)}/${engine.totalWaves}")
            StatusItem("State", statusLabel(snapshot.status))
        }

        GameBoard(
            map = map,
            engine = engine,
            snapshot = snapshot,
            selectedTowerId = selectedTowerId,
            rangeOverlay = rangeOverlay,
            onCellTap = { cell ->
                val existing = snapshot.towers.firstOrNull { it.cell == cell }
                if (existing != null) {
                    selectedTowerId = existing.id
                    selectedDefinitionId = null
                    notice = null
                } else if (selectedDefinitionId == null) {
                    selectedTowerId = null
                } else if (engine.placeTower(selectedDefinitionId!!, cell)) {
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
                .clip(RoundedCornerShape(16.dp))
                .border(
                    1.dp,
                    parseColor(map.theme.accent).copy(alpha = 0.45f),
                    RoundedCornerShape(16.dp),
                ),
        )

        if (notice != null) {
            Text(notice!!, color = MaterialTheme.colorScheme.error, fontSize = 13.sp)
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Button(
                modifier = Modifier.weight(1f),
                enabled = snapshot.status == MatchStatus.READY && snapshot.currentWave < engine.totalWaves,
                onClick = {
                    if (engine.startWave()) {
                        refresh()
                        notice = null
                    } else {
                        notice = "The next wave cannot start right now."
                    }
                },
            ) {
                Text(if (snapshot.currentWave == 0) "Start wave" else "Next wave")
            }
            OutlinedButton(
                modifier = Modifier.weight(1f),
                enabled = snapshot.status == MatchStatus.RUNNING || snapshot.status == MatchStatus.PAUSED,
                onClick = {
                    engine.togglePause()
                    refresh()
                },
            ) {
                Text(if (snapshot.status == MatchStatus.PAUSED) "Resume" else "Pause")
            }
        }

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text("Speed", fontSize = 13.sp)
            (1..3).forEach { speed ->
                FilterChip(
                    selected = snapshot.speed == speed,
                    onClick = {
                        engine.setSpeed(speed)
                        refresh()
                        onSpeedChanged(speed)
                    },
                    label = { Text("${speed}×") },
                )
            }
        }

        if (snapshot.status == MatchStatus.WON || snapshot.status == MatchStatus.LOST) {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(
                        text = if (snapshot.status == MatchStatus.WON) "Map complete!" else "Base destroyed",
                        style = MaterialTheme.typography.titleLarge,
                    )
                    Text(
                        text = if (snapshot.status == MatchStatus.WON) {
                            nextMap?.let { "Progress saved — ${it.name} is now available." }
                                ?: "Progress saved — map complete."
                        } else {
                            "The base reached zero lives. Restart to try another defense."
                        },
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Button(onClick = {
                        matchKey += 1
                        selectedTowerId = null
                        selectedDefinitionId = null
                        notice = null
                    }) {
                        Text("Restart match")
                    }
                }
            }
        }

        Text("Towers", style = MaterialTheme.typography.titleMedium)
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
            Text(
                text = "Select a tower, then tap a plot. Tap a placed tower to manage it.",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 13.sp,
            )
        } else {
            val definition = engine.towerDefinition(selectedTower.definitionId)
            val stats = engine.statsFor(selectedTower)
            val upgradeCost = engine.upgradeCostFor(selectedTower.id)
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Text(
                        text = "${definition.name} · Level ${selectedTower.level}",
                        style = MaterialTheme.typography.titleMedium,
                    )
                    Text(
                        text = String.format(
                            Locale.US,
                            "Damage %.0f · Range %.1f · Cooldown %.1fs",
                            stats.damage,
                            stats.range,
                            stats.cooldown,
                        ),
                        fontSize = 13.sp,
                    )
                    Text(
                        text = "${selectedTower.kills} kills · ${selectedTower.damageDealt.toInt()} damage dealt",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontSize = 12.sp,
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(TargetingMode.entries.toList()) { targeting ->
                            FilterChip(
                                selected = selectedTower.targeting == targeting,
                                onClick = {
                                    engine.setTargeting(selectedTower.id, targeting)
                                    refresh()
                                },
                                label = { Text(targetingLabel(targeting), fontSize = 11.sp) },
                            )
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            modifier = Modifier.weight(1f),
                            enabled = upgradeCost != null && snapshot.gold >= upgradeCost,
                            onClick = {
                                if (engine.upgradeTower(selectedTower.id)) {
                                    refresh()
                                    notice = null
                                } else {
                                    notice = "Upgrade unavailable."
                                }
                            },
                        ) {
                            Text(if (upgradeCost == null) "Max level" else "Upgrade · $upgradeCost")
                        }
                        OutlinedButton(
                            modifier = Modifier.weight(1f),
                            onClick = {
                                engine.sellTower(selectedTower.id)
                                selectedTowerId = null
                                refresh()
                            },
                        ) {
                            Text("Sell · +${engine.sellValueFor(selectedTower.id)}")
                        }
                    }
                }
            }
        }

        Text(
            text = "Deterministic Kotlin core · 60 Hz fixed steps",
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 12.sp,
        )
    }
}

@Composable
private fun StatusItem(label: String, value: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp)
        Text(value, fontWeight = androidx.compose.ui.text.font.FontWeight.Bold, fontSize = 15.sp)
    }
}

private fun displayWave(state: GameState, totalWaves: Int): Int =
    if (state.waveActive) state.currentWave else (state.currentWave + 1).coerceAtMost(totalWaves)

private fun statusLabel(status: MatchStatus): String = when (status) {
    MatchStatus.READY -> "Ready"
    MatchStatus.RUNNING -> "Live"
    MatchStatus.PAUSED -> "Paused"
    MatchStatus.WON -> "Won"
    MatchStatus.LOST -> "Lost"
}

private fun targetingLabel(targeting: TargetingMode): String = when (targeting) {
    TargetingMode.FIRST -> "First"
    TargetingMode.LAST -> "Last"
    TargetingMode.STRONGEST -> "Strong"
    TargetingMode.WEAKEST -> "Weak"
    TargetingMode.CLOSEST -> "Close"
}
