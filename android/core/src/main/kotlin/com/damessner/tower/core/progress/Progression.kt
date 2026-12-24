package com.damessner.tower.core.progress

import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.model.TowerDefinition

object Progression {
    fun reconcile(content: GameContent, save: SaveData): SaveData {
        val mapIds = content.maps.map { it.id }.toSet()
        val firstMapId = content.maps.first().id
        val completed = save.completedMapIds.filter { it in mapIds }.distinct()
        val earnedUnlocks = content.maps
            .filter { it.unlockAfter == null || it.unlockAfter in completed }
            .map { it.id }
        val unlocked = (save.unlockedMapIds + earnedUnlocks + firstMapId)
            .filter { it in mapIds }
            .distinct()
        val selected = if (save.selectedMapId in unlocked) save.selectedMapId else firstMapId
        return save.copy(
            selectedMapId = selected,
            unlockedMapIds = unlocked,
            completedMapIds = completed.filter { it in unlocked },
        )
    }

    fun selectMap(content: GameContent, save: SaveData, mapId: String): SaveData {
        val current = reconcile(content, save)
        require(mapId in current.unlockedMapIds) { "Map $mapId is locked" }
        return current.copy(selectedMapId = mapId)
    }

    fun completeMap(content: GameContent, save: SaveData, mapId: String): SaveData {
        val current = reconcile(content, save)
        require(mapId in current.unlockedMapIds) { "Map $mapId is locked" }
        val completed = (current.completedMapIds + mapId).distinct()
        val newlyUnlocked = content.maps.filter { it.unlockAfter == mapId }.map { it.id }
        return current.copy(
            completedMapIds = completed,
            unlockedMapIds = (current.unlockedMapIds + newlyUnlocked).distinct(),
        )
    }

    fun availableTowers(content: GameContent, save: SaveData): List<TowerDefinition> {
        val unlocked = reconcile(content, save).unlockedMapIds.toSet()
        return content.towers.filter { it.unlockMap in unlocked }
    }
}
