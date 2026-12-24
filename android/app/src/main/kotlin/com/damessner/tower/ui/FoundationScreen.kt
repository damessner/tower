package com.damessner.tower.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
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
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(Color(0xFF050811), Color(0xFF0B1424), Color(0xFF050811)),
                ),
            ),
    ) {
        Canvas(modifier = Modifier.matchParentSize()) {
            drawCircle(
                brush = Brush.radialGradient(
                    listOf(Color(0xFF67E8F9).copy(alpha = 0.08f), Color.Transparent),
                    center = Offset(size.width * 0.1f, 0f),
                    radius = size.width * 0.8f,
                ),
                radius = size.width * 0.8f,
                center = Offset(size.width * 0.1f, 0f),
            )
            drawCircle(
                brush = Brush.radialGradient(
                    listOf(Color(0xFFC084FC).copy(alpha = 0.06f), Color.Transparent),
                    center = Offset(size.width, size.height * 0.75f),
                    radius = size.width,
                ),
                radius = size.width,
                center = Offset(size.width, size.height * 0.75f),
            )
        }
        Surface(
            modifier = Modifier.fillMaxSize().safeDrawingPadding(),
            color = Color.Transparent,
        ) {
            when (val current = state) {
                FoundationUiState.Loading -> LoadingContent()
                is FoundationUiState.Error -> ErrorContent(current.message)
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
}

@Composable
private fun LoadingContent() {
    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        BrandMark(modifier = Modifier.size(72.dp))
        Text(
            text = "INITIALIZING DEFENSE GRID",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.padding(top = 20.dp, bottom = 16.dp),
        )
        CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
    }
}

@Composable
private fun ErrorContent(message: String) {
    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        BrandMark(modifier = Modifier.size(72.dp))
        Text(
            text = "UNABLE TO START TOWER",
            style = MaterialTheme.typography.titleLarge,
            modifier = Modifier.padding(top = 20.dp),
        )
        Text(
            text = message,
            color = MaterialTheme.colorScheme.error,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 8.dp),
        )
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
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        GameHeader(content)
        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            items(content.maps, key = { it.id }) { map ->
                MapSelectCard(
                    map = map,
                    selected = map.id == selectedMap.id,
                    unlocked = map.id in save.unlockedMapIds,
                    completed = map.id in save.completedMapIds,
                    onClick = { onMapSelected(map.id) },
                )
            }
        }
        MapSummaryCard(selectedMap)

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
        Text(
            text = "OFFLINE  /  DETERMINISTIC  /  60 HZ",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
        )
    }
}

@Composable
private fun GameHeader(content: GameContent) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            BrandMark(modifier = Modifier.size(54.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "TOWER DEFENSE",
                    style = MaterialTheme.typography.headlineMedium,
                    color = MaterialTheme.colorScheme.onBackground,
                )
                Text(
                    text = "STEP 7  /  ILLUSTRATED EDITION",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.primary,
                )
            }
        }
        Surface(
            color = MaterialTheme.colorScheme.surface.copy(alpha = 0.82f),
            shape = RoundedCornerShape(10.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            Text(
                text = "${content.maps.size} MAPS   /   ${content.towers.size} TOWERS   /   ${content.enemies.size} ENEMIES",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            )
        }
    }
}

@Composable
private fun BrandMark(modifier: Modifier = Modifier) {
    val primary = MaterialTheme.colorScheme.primary
    val secondary = MaterialTheme.colorScheme.secondary
    Canvas(modifier) {
        val unit = minOf(size.width, size.height) / 64f
        withTransform({ scale(unit, unit) }) {
            val hex = Path().apply {
                moveTo(32f, 3f)
                lineTo(55f, 16f)
                lineTo(55f, 44f)
                lineTo(32f, 59f)
                lineTo(9f, 44f)
                lineTo(9f, 16f)
                close()
            }
            drawPath(hex, Color(0xFF0D1524))
            drawPath(hex, primary, style = Stroke(2.2f))
            drawCircle(secondary.copy(alpha = 0.12f), 22f, Offset(32f, 32f))
            drawLine(primary, Offset(32f, 15f), Offset(32f, 46f), 4f, StrokeCap.Round)
            drawLine(primary, Offset(32f, 27f), Offset(20f, 39f), 3f, StrokeCap.Round)
            drawLine(primary, Offset(32f, 27f), Offset(44f, 39f), 3f, StrokeCap.Round)
            drawCircle(secondary, 7f, Offset(32f, 23f))
            drawCircle(Color.White, 2.5f, Offset(32f, 23f))
        }
    }
}

@Composable
private fun MapSelectCard(
    map: GameMap,
    selected: Boolean,
    unlocked: Boolean,
    completed: Boolean,
    onClick: () -> Unit,
) {
    val accent = remember(map) { parseColor(map.theme.accent) }
    val status = when {
        completed -> "COMPLETE"
        unlocked -> "READY"
        else -> "LOCKED"
    }
    Surface(
        onClick = onClick,
        enabled = unlocked,
        modifier = Modifier.width(172.dp),
        shape = RoundedCornerShape(16.dp),
        color = when {
            selected -> lerp(MaterialTheme.colorScheme.surface, accent, 0.13f)
            unlocked -> MaterialTheme.colorScheme.surface.copy(alpha = 0.82f)
            else -> MaterialTheme.colorScheme.surface.copy(alpha = 0.58f)
        },
        border = androidx.compose.foundation.BorderStroke(
            width = if (selected) 2.dp else 1.dp,
            color = when {
                selected -> accent
                unlocked -> MaterialTheme.colorScheme.outline
                else -> MaterialTheme.colorScheme.outlineVariant
            },
        ),
        shadowElevation = if (selected) 8.dp else 2.dp,
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(7.dp),
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(
                    text = "0${map.order}",
                    style = MaterialTheme.typography.labelSmall,
                    color = if (unlocked) accent else MaterialTheme.colorScheme.outline,
                )
                Text(
                    text = status,
                    style = MaterialTheme.typography.labelSmall,
                    color = when {
                        completed -> Color(0xFF4ADE80)
                        unlocked -> MaterialTheme.colorScheme.onSurfaceVariant
                        else -> MaterialTheme.colorScheme.outline
                    },
                )
            }
            Text(
                text = map.name,
                style = MaterialTheme.typography.titleMedium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                color = if (unlocked) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                text = if (unlocked) "TAP TO DEPLOY" else "COMPLETE PRIOR SECTOR",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 8.sp,
            )
        }
    }
}

@Composable
private fun MapSummaryCard(map: GameMap) {
    val accent = remember(map) { parseColor(map.theme.accent) }
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = lerp(MaterialTheme.colorScheme.surface, accent, 0.07f),
        border = androidx.compose.foundation.BorderStroke(1.dp, accent.copy(alpha = 0.38f)),
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(
                shape = CircleShape,
                color = accent.copy(alpha = 0.13f),
                border = androidx.compose.foundation.BorderStroke(1.dp, accent.copy(alpha = 0.55f)),
            ) {
                Text(
                    text = "0${map.order}",
                    color = accent,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                )
            }
            Column {
                Text(text = map.name, style = MaterialTheme.typography.titleLarge)
                Text(
                    text = map.description,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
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
        text = "Interactive map preview",
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        style = MaterialTheme.typography.bodyMedium,
    )
    MapCanvas(
        map = map,
        modifier = Modifier
            .fillMaxWidth()
            .aspectRatio(16f / 10f)
            .clip(RoundedCornerShape(18.dp))
            .border(2.dp, parseColor(map.theme.accent).copy(alpha = 0.45f), RoundedCornerShape(18.dp)),
    )
    SectionTitle("AVAILABLE TOWERS  /  ${availableTowers.size}")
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
internal fun SectionTitle(text: String) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(
            modifier = Modifier
                .size(width = 4.dp, height = 16.dp)
                .background(MaterialTheme.colorScheme.primary, CircleShape),
        )
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.primary,
        )
    }
}

@Composable
internal fun TowerPaletteItem(
    tower: TowerDefinition,
    selected: Boolean,
    onClick: () -> Unit,
) {
    val shape = RoundedCornerShape(18.dp)
    val accent = remember(tower) { parseColor(tower.color) }
    Column(
        modifier = Modifier
            .width(126.dp)
            .clip(shape)
            .background(
                Brush.verticalGradient(
                    listOf(
                        lerp(MaterialTheme.colorScheme.surfaceVariant, accent, if (selected) 0.14f else 0.04f),
                        MaterialTheme.colorScheme.surface,
                    ),
                ),
            )
            .border(
                width = if (selected) 2.dp else 1.dp,
                color = if (selected) accent else MaterialTheme.colorScheme.outlineVariant,
                shape = shape,
            )
            .clickable(onClick = onClick)
            .padding(10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        Box {
            TowerSprite(tower = tower, modifier = Modifier.size(72.dp))
            if (selected) {
                Box(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .size(8.dp)
                        .background(accent, CircleShape),
                )
            }
        }
        Text(
            text = tower.name,
            fontSize = 12.sp,
            lineHeight = 15.sp,
            fontWeight = FontWeight.SemiBold,
            minLines = 2,
            maxLines = 2,
            textAlign = TextAlign.Center,
        )
        Surface(
            color = accent.copy(alpha = 0.12f),
            shape = CircleShape,
        ) {
            Text(
                text = "${tower.cost} G",
                style = MaterialTheme.typography.labelSmall,
                color = accent,
                modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
            )
        }
    }
}
