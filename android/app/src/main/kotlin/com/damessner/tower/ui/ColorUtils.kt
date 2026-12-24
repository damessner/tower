package com.damessner.tower.ui

import androidx.compose.ui.graphics.Color

private val HEX_COLOR = Regex("^#[0-9a-fA-F]{6}$")

fun parseColor(value: String): Color {
    require(HEX_COLOR.matches(value)) { "Invalid color $value" }
    return Color(0xFF000000L or value.substring(1).toLong(16))
}
