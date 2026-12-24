package com.damessner.tower.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.model.GameMap
import com.damessner.tower.core.model.TowerDefinition
import com.damessner.tower.core.progress.Progression
import com.damessner.tower.core.progress.SaveData

@Composable
fun FoundationScreen(viewModel: FoundationViewModel) {
    val state by viewModel.state.collectAsState()
    Surface(
        modifier = Modifier.fillMaxSize().safeDrawingPadding(),
        color = MaterialTheme.colorScheme.background,
    ) {
        when (val current = state) {
            FoundationUiState.Loading -> Box(
                modifier = Modifier.fillMaxSize(),
                contentAlignment = Alignment.Center,
            ) {
                CircularProgressIndicator()
            }

            is FoundationUiState.Error -> Column(
                modifier = Modifier.fillMaxSize().padding(24.dp),
                verticalArrangement = Arrangement.Center,
            ) {
                Text("Unable to start Tower", style = MaterialTheme.typography.titleLarge)
                Text(
                    text = current.message,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 8.dp),
                )
            }

            is FoundationUiState.Ready -> FoundationContent(
                content = current.content,
                save = current.save,
                onMapSelected = viewModel::selectMap,
                onMatchCompleted = viewModel::completeMap,
                onSpeedChanged = viewModel::updateGameSpeed,
            )
        }
    }
}

@Composable
private fun FoundationContent(
    content: GameContent,
    save: SaveData,
    onMapSelected: (String) -> Unit,
    onMatchCompleted: (String) -> Unit,
    onSpeedChanged: (Int) -> Unit,
) {
    val selectedMap = content.maps.first { it.id == save.selectedMapId }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Column {
            Text("Tower Defense", style = MaterialTheme.typography.headlineMedium)
            Text(
                text = "Step 4 · Behavior framework + Desert Ruins",
                color = MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.SemiBold,
            )
            Text(
                text = "${content.towers.size} towers · ${content.enemies.size} enemies · ${content.maps.size} maps",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 13.sp,
            )
        }

        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(content.maps, key = { it.id }) { map ->
                val unlocked = map.id in save.unlockedMapIds
                FilterChip(
                    selected = map.id == selectedMap.id,
                    enabled = unlocked,
                    onClick = { onMapSelected(map.id) },
                    label = { Text(if (unlocked) map.name else "${map.name} (locked)") },
                )
            }
        }

        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(selectedMap.name, style = MaterialTheme.typography.titleLarge)
            Text(
                text = selectedMap.description,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 13.sp,
            )
        }

        if (selectedMap.id in PlayableMaps.mapIds) {
            GameSession(
                content = content,
                save = save,
                map = selectedMap,
                onMatchCompleted = onMatchCompleted,
                onSpeedChanged = onSpeedChanged,
            )
        } else {
            MapPreview(content = content, save = save, map = selectedMap)
        }
    }
}

@Composable
private fun MapPreview(content: GameContent, save: SaveData, map: GameMap) {
    val availableTowers = Progression.availableTowers(content, save)
    var selectedTowerId by rememberSaveable(map.id) { mutableStateOf<String?>(null) }

    LaunchedEffect(save.unlockedMapIds) {
        if (selectedTowerId !in availableTowers.map { it.id }) selectedTowerId = null
    }

    Text(
        text = "Gameplay for this map arrives in a later content step.",
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        fontSize = 13.sp,
    )
    MapCanvas(
        map = map,
        modifier = Modifier
            .fillMaxWidth()
            .aspectRatio(16f / 10f)
            .clip(RoundedCornerShape(16.dp))
            .border(1.dp, parseColor(map.theme.accent).copy(alpha = 0.45f), RoundedCornerShape(16.dp)),
    )
    Text("Available towers (${availableTowers.size})", style = MaterialTheme.typography.titleMedium)
    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        items(availableTowers, key = { it.id }) { tower ->
            TowerPaletteItem(
                tower = tower,
                selected = tower.id == selectedTowerId,
                onClick = { selectedTowerId = if (selectedTowerId == tower.id) null else tower.id },
            )
        }
    }
}

@Composable
internal fun TowerPaletteItem(
    tower: TowerDefinition,
    selected: Boolean,
    onClick: () -> Unit,
) {
    val shape = RoundedCornerShape(12.dp)
    val borderColor = if (selected) parseColor(tower.color) else Color(0xFF1E293B)
    Column(
        modifier = Modifier
            .width(118.dp)
            .clip(shape)
            .background(MaterialTheme.colorScheme.surface)
            .border(1.dp, borderColor, shape)
            .clickable(onClick = onClick)
            .padding(8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        TowerSprite(tower = tower, modifier = Modifier.size(64.dp))
        Text(
            text = tower.name,
            fontSize = 12.sp,
            lineHeight = 14.sp,
            minLines = 2,
            maxLines = 2,
            textAlign = TextAlign.Center,
        )
        Text(
            text = "${tower.cost} gold",
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 11.sp,
        )
    }
}
