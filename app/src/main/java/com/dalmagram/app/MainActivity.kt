package com.dalmagram.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChatBubble
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

private val Ink = Color(0xFF17233C)
private val Blue = Color(0xFF3978F6)
private val Pale = Color(0xFFF3F6FC)
private val Muted = Color(0xFF8792A6)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { DalmagramApp() }
    }
}

private data class AuthResult(val token: String, val username: String)

private object DalmagramApi {
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    suspend fun authenticate(register: Boolean, username: String, password: String, displayName: String): AuthResult =
        withContext(Dispatchers.IO) {
            val payload = JSONObject()
                .put("username", username.trim().lowercase())
                .put("password", password)
            if (register) payload.put("displayName", displayName.trim())
            val endpoint = if (register) "/auth/register" else "/auth/login"
            val base = BuildConfig.API_BASE_URL.trimEnd('/')
            if (base.contains("YOUR-DALMAGRAM-API")) {
                throw IOException("Сервер ещё не подключён. Сначала нужно развернуть backend и указать его адрес.")
            }
            val request = Request.Builder()
                .url(base + endpoint)
                .post(payload.toString().toRequestBody(jsonType))
                .build()
            client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                val data = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
                if (!response.isSuccessful) {
                    throw IOException(data.optString("error").ifBlank { "Ошибка сервера (" + response.code + ")" })
                }
                val token = data.optString("token")
                if (token.isBlank()) throw IOException("Сервер не вернул токен входа.")
                AuthResult(token, data.optString("username", username))
            }
        }
}

@Composable
fun DalmagramApp() {
    var session by remember { mutableStateOf<AuthResult?>(null) }
    MaterialTheme(colorScheme = lightColorScheme(primary = Blue, background = Pale, surface = Color.White)) {
        if (session == null) {
            AuthScreen(onAuthenticated = { session = it })
        } else {
            HomeScreen(username = session!!.username, onLogout = { session = null })
        }
    }
}

@Composable
private fun AuthScreen(onAuthenticated: (AuthResult) -> Unit) {
    var register by remember { mutableStateOf(true) }
    var username by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    Box(Modifier.fillMaxSize().background(Pale).padding(24.dp), contentAlignment = Alignment.Center) {
        Column(
            Modifier.fillMaxWidth().background(Color.White, RoundedCornerShape(28.dp)).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(Modifier.size(64.dp).background(Blue, RoundedCornerShape(22.dp)), contentAlignment = Alignment.Center) {
                Icon(Icons.Default.ChatBubble, null, tint = Color.White, modifier = Modifier.size(32.dp))
            }
            Spacer(Modifier.height(16.dp))
            Text("Dalmagram", color = Ink, fontSize = 29.sp, fontWeight = FontWeight.ExtraBold)
            Text("Общайся свободно", color = Muted, fontSize = 14.sp)
            Spacer(Modifier.height(26.dp))
            Text(if (register) "Создать аккаунт" else "С возвращением", color = Ink, fontSize = 21.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(16.dp))
            OutlinedTextField(
                value = username, onValueChange = { username = it; error = "" },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text("Никнейм") }, leadingIcon = { Icon(Icons.Default.Person, null) },
                placeholder = { Text("например, damir_01") }
            )
            if (register) {
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = displayName, onValueChange = { displayName = it },
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("Отображаемое имя") }
                )
            }
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = password, onValueChange = { password = it; error = "" },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                label = { Text("Пароль") }, leadingIcon = { Icon(Icons.Default.Lock, null) },
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password)
            )
            Spacer(Modifier.height(10.dp))
            Text(
                "Регистрация без номера телефона и электронной почты.",
                color = Muted, fontSize = 12.sp
            )
            if (error.isNotBlank()) {
                Spacer(Modifier.height(10.dp))
                Text(error, color = MaterialTheme.colorScheme.error, fontSize = 13.sp)
            }
            Spacer(Modifier.height(18.dp))
            Button(
                onClick = {
                    error = ""
                    if (!username.matches(Regex("[a-zA-Z0-9_]{3,24}"))) {
                        error = "Никнейм: 3–24 символа, латинские буквы, цифры и _."
                    } else if (password.length < 10) {
                        error = "Пароль должен содержать минимум 10 символов."
                    } else if (register && displayName.isBlank()) {
                        error = "Введи отображаемое имя."
                    } else {
                        busy = true
                        scope.launch {
                            try {
                                val result = DalmagramApi.authenticate(register, username, password, displayName)
                                onAuthenticated(result)
                            } catch (e: Exception) {
                                error = e.message ?: "Не удалось подключиться."
                            } finally {
                                busy = false
                            }
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth().height(52.dp),
                enabled = !busy,
                shape = RoundedCornerShape(16.dp)
            ) {
                if (busy) CircularProgressIndicator(Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp)
                else Text(if (register) "Зарегистрироваться" else "Войти", fontWeight = FontWeight.Bold)
            }
            TextButton(onClick = { register = !register; error = "" }) {
                Text(if (register) "Уже есть аккаунт? Войти" else "Нет аккаунта? Создать")
            }
            Text("Пароль никому не показывается. Не используй пароль от других сервисов.", color = Muted, fontSize = 11.sp)
        }
    }
}

@Composable
private fun HomeScreen(username: String, onLogout: () -> Unit) {
    Column(Modifier.fillMaxSize().background(Pale).padding(22.dp)) {
        Text("Dalmagram", color = Ink, fontSize = 28.sp, fontWeight = FontWeight.ExtraBold)
        Text("Привет, @" + username, color = Muted)
        Spacer(Modifier.height(28.dp))
        Surface(color = Color.White, shape = RoundedCornerShape(22.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(20.dp)) {
                Text("Аккаунт создан", color = Ink, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(8.dp))
                Text("Авторизация прошла успешно. Следующий этап — подключить реальные личные и групповые чаты.", color = Muted)
            }
        }
        Spacer(Modifier.weight(1f))
        OutlinedButton(onClick = onLogout, modifier = Modifier.fillMaxWidth()) { Text("Выйти из аккаунта") }
    }
}