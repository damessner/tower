package com.damessner.tower.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val TowerColors = darkColorScheme(
    primary = Color(0xFF34D399),
    onPrimary = Color(0xFF06231A),
    background = Color(0xFF080B12),
    onBackground = Color(0xFFF4F1E8),
    surface = Color(0xFF0F1626),
    onSurface = Color(0xFFF4F1E8),
    surfaceVariant = Color(0xFF1E293B),
    onSurfaceVariant = Color(0xFF94A3B8),
)

@Composable
fun TowerTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = TowerColors, content = content)
}
