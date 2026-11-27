package com.dalmagram.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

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

@Composable
fun DalmagramApp() {
    var tab by remember { mutableStateOf(0) }
    var selectedChat by remember { mutableStateOf<Chat?>(null) }
    MaterialTheme(colorScheme = lightColorScheme(primary = Blue, background = Pale, surface = Color.White)) {
        if (selectedChat != null) {
            ChatScreen(chat = selectedChat!!, onBack = { selectedChat = null })
        } else {
            Scaffold(
                containerColor = Pale,
                bottomBar = {
                    NavigationBar(containerColor = Color.White) {
                        NavigationBarItem(selected = tab == 0, onClick = { tab = 0 }, icon = { Icon(Icons.Default.ChatBubble, null) }, label = { Text("Чаты") })
                        NavigationBarItem(selected = tab == 1, onClick = { tab = 1 }, icon = { Icon(Icons.Default.Campaign, null) }, label = { Text("Каналы") })
                        NavigationBarItem(selected = tab == 2, onClick = { tab = 2 }, icon = { Icon(Icons.Default.Person, null) }, label = { Text("Профиль") })
                    }
                }
            ) { padding ->
                when (tab) {
                    0 -> ChatsScreen(Modifier.padding(padding), onOpen = { selectedChat = it })
                    1 -> PlaceholderScreen("Каналы", "Здесь будут каналы Dalmagram")
                    else -> PlaceholderScreen("Профиль", "Твой профиль и настройки")
                }
            }
        }
    }
}

data class Chat(val name: String, val message: String, val time: String, val initials: String, val color: Color, val unread: Int = 0)

private val sampleChats = listOf(
    Chat("Команда Dalmagram", "Добро пожаловать! Это начало проекта.", "12:42", "D", Color(0xFF4F83F1), 2),
    Chat("Аня", "Отправила тебе стикер", "11:18", "А", Color(0xFFE58A9B)),
    Chat("Илья", "Давай созвонимся позже", "Вчера", "И", Color(0xFF48A995)),
    Chat("Любимые мемы", "Макс: ахахах", "Вт", "М", Color(0xFFAA83D8), 5)
)

@Composable
fun ChatsScreen(modifier: Modifier = Modifier, onOpen: (Chat) -> Unit) {
    Column(modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 18.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Dalmagram", color = Ink, fontSize = 27.sp, fontWeight = FontWeight.ExtraBold)
                Text("Общайся свободно", color = Muted, fontSize = 13.sp)
            }
            IconButton(onClick = {}) { Icon(Icons.Default.Search, "Поиск", tint = Ink) }
            IconButton(onClick = {}) { Icon(Icons.Default.Edit, "Новое сообщение", tint = Blue) }
        }
        Surface(Modifier.fillMaxWidth().padding(horizontal = 16.dp), shape = RoundedCornerShape(18.dp), color = Color.White) {
            Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.Search, null, tint = Muted)
                Spacer(Modifier.width(10.dp))
                Text("Поиск по чатам и людям", color = Muted, fontSize = 14.sp)
            }
        }
        Text("Все сообщения", Modifier.padding(start = 20.dp, top = 24.dp, bottom = 10.dp), color = Ink, fontWeight = FontWeight.Bold, fontSize = 17.sp)
        LazyColumn(contentPadding = PaddingValues(bottom = 16.dp)) {
            items(sampleChats) { chat ->
                Row(Modifier.fillMaxWidth().clickable { onOpen(chat) }.padding(horizontal = 18.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(54.dp).clip(CircleShape).background(chat.color), contentAlignment = Alignment.Center) {
                        Text(chat.initials, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 21.sp)
                    }
                    Spacer(Modifier.width(13.dp))
                    Column(Modifier.weight(1f)) {
                        Text(chat.name, color = Ink, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        Spacer(Modifier.height(4.dp))
                        Text(chat.message, color = Muted, fontSize = 13.sp, maxLines = 1)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(chat.time, color = Muted, fontSize = 11.sp)
                        if (chat.unread > 0) {
                            Spacer(Modifier.height(7.dp))
                            Box(Modifier.clip(CircleShape).background(Blue).padding(horizontal = 7.dp, vertical = 3.dp)) {
                                Text(chat.unread.toString(), color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ChatScreen(chat: Chat, onBack: () -> Unit) {
    var message by remember { mutableStateOf("") }
    var sent by remember { mutableStateOf(listOf<String>()) }
    Column(Modifier.fillMaxSize().background(Pale)) {
        Row(Modifier.fillMaxWidth().background(Color.White).padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, "Назад") }
            Column(Modifier.weight(1f)) {
                Text(chat.name, color = Ink, fontWeight = FontWeight.Bold)
                Text("был(а) недавно", color = Muted, fontSize = 11.sp)
            }
            IconButton(onClick = {}) { Icon(Icons.Default.Call, "Позвонить", tint = Blue) }
            IconButton(onClick = {}) { Icon(Icons.Default.MoreVert, "Ещё") }
        }
        Column(Modifier.weight(1f).fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.Bottom) {
            Text("Это начало вашей переписки", Modifier.align(Alignment.CenterHorizontally).padding(bottom = 16.dp), color = Muted, fontSize = 12.sp)
            sent.forEach { msg ->
                Text(msg, Modifier.align(Alignment.End).padding(vertical = 4.dp).clip(RoundedCornerShape(16.dp)).background(Blue).padding(12.dp), color = Color.White)
            }
        }
        Row(Modifier.fillMaxWidth().background(Color.White).padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = {}) { Icon(Icons.Default.AttachFile, "Прикрепить", tint = Muted) }
            OutlinedTextField(value = message, onValueChange = { message = it }, modifier = Modifier.weight(1f), placeholder = { Text("Сообщение…") }, shape = RoundedCornerShape(24.dp), singleLine = true)
            IconButton(onClick = { if (message.isNotBlank()) { sent = sent + message.trim(); message = "" } }) { Icon(Icons.Default.Send, "Отправить", tint = Blue) }
        }
    }
}

@Composable
fun PlaceholderScreen(title: String, subtitle: String) {
    Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(title, fontSize = 26.sp, fontWeight = FontWeight.Bold, color = Ink)
        Spacer(Modifier.height(8.dp))
        Text(subtitle, color = Muted)
        Spacer(Modifier.height(12.dp))
        Text("Раздел появится в следующих версиях", color = Blue, fontSize = 13.sp)
    }
}