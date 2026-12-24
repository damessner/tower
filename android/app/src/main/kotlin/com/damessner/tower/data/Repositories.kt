package com.damessner.tower.data

import android.content.Context
import android.content.res.AssetManager
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.core.DataStore
import com.damessner.tower.core.content.GameContentParser
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.progress.SaveData
import com.damessner.tower.core.progress.SaveDataCodec
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import java.io.IOException

interface ContentRepository {
    fun load(): GameContent
}

interface SaveStore {
    val save: Flow<SaveData>
    suspend fun write(save: SaveData)
}

class AssetContentRepository(private val assets: AssetManager) : ContentRepository {
    override fun load(): GameContent = assets.open(CONTENT_FILE).bufferedReader().use { reader ->
        GameContentParser().parse(reader.readText())
    }

    private companion object {
        const val CONTENT_FILE = "game-content.json"
    }
}

private val Context.saveDataStore: DataStore<Preferences> by preferencesDataStore(name = "tower-save")
private val SAVE_JSON = stringPreferencesKey("save_json")

class DataStoreSaveStore(context: Context) : SaveStore {
    private val dataStore = context.applicationContext.saveDataStore

    override val save: Flow<SaveData> = dataStore.data
        .catch { cause ->
            if (cause is IOException) emit(emptyPreferences()) else throw cause
        }
        .map { preferences -> SaveDataCodec.decodeOrDefault(preferences[SAVE_JSON]) }

    override suspend fun write(save: SaveData) {
        dataStore.edit { preferences ->
            preferences[SAVE_JSON] = SaveDataCodec.encode(save)
        }
    }
}
