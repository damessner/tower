package com.damessner.tower.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val TowerColors = darkColorScheme(
    primary = Color(0xFF67E8F9),
    onPrimary = Color(0xFF06232A),
    primaryContainer = Color(0xFF123B4A),
    onPrimaryContainer = Color(0xFFCFFAFE),
    secondary = Color(0xFFC084FC),
    onSecondary = Color(0xFF25123D),
    tertiary = Color(0xFFFBBF24),
    onTertiary = Color(0xFF3B2703),
    background = Color(0xFF050811),
    onBackground = Color(0xFFE8F0FA),
    surface = Color(0xFF0D1524),
    onSurface = Color(0xFFE8F0FA),
    surfaceVariant = Color(0xFF182337),
    onSurfaceVariant = Color(0xFF9FB0C7),
    outline = Color(0xFF31435E),
    outlineVariant = Color(0xFF1D2B40),
    error = Color(0xFFFB7185),
    onError = Color(0xFF3F0B16),
)

private val TowerTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 34.sp,
        letterSpacing = (-0.8).sp,
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 27.sp,
        letterSpacing = 1.2.sp,
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 21.sp,
        letterSpacing = 0.2.sp,
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        letterSpacing = 0.3.sp,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp,
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Bold,
        fontSize = 10.sp,
        letterSpacing = 1.4.sp,
    ),
)

@Composable
fun TowerTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = TowerColors,
        typography = TowerTypography,
        shapes = Shapes(
            extraSmall = androidx.compose.foundation.shape.RoundedCornerShape(6.dp),
            small = androidx.compose.foundation.shape.RoundedCornerShape(10.dp),
            medium = androidx.compose.foundation.shape.RoundedCornerShape(16.dp),
            large = androidx.compose.foundation.shape.RoundedCornerShape(22.dp),
            extraLarge = androidx.compose.foundation.shape.RoundedCornerShape(28.dp),
        ),
        content = content,
    )
}
