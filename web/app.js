// Set this to the deployed HTTPS API URL when the backend is online.
const API_BASE_URL = "";
const modal = document.getElementById("authModal");
const form = document.getElementById("authForm");
const message = document.getElementById("formMessage");
const nameLabel = document.getElementById("displayNameLabel");
const nameInput = document.getElementById("displayName");
const title = document.getElementById("authTitle");
const subtitle = document.getElementById("authSub");
const submit = document.getElementById("submitAuth");
const switchLine = document.getElementById("switchAuth");
let mode = "register";
function openAuth(nextMode){mode=nextMode;modal.classList.add("open");modal.setAttribute("aria-hidden","false");document.body.style.overflow="hidden";renderMode();setTimeout(()=>document.getElementById("username").focus(),80)}
function closeAuth(){modal.classList.remove("open");modal.setAttribute("aria-hidden","true");document.body.style.overflow="";message.textContent="";form.reset()}
function renderMode(){const registering=mode==="register";nameLabel.hidden=!registering;nameInput.required=registering;title.textContent=registering?"Создай свой аккаунт":"С возвращением!";subtitle.textContent=registering?"Только никнейм, имя и пароль. Номер телефона не нужен.":"Войди, используя свой никнейм и пароль.";submit.innerHTML=registering?'Создать аккаунт <span>→</span>':'Войти <span>→</span>';document.getElementById("password").autocomplete=registering?"new-password":"current-password";switchLine.innerHTML=registering?'Уже есть аккаунт? <button type="button" id="switchMode">Войти</button>':'Впервые здесь? <button type="button" id="switchMode">Создать аккаунт</button>';document.getElementById("switchMode").onclick=()=>{mode=registering?"login":"register";renderMode()};message.textContent="";message.className="form-message"}
["openLogin","heroLogin"].forEach(id=>document.getElementById(id).onclick=()=>openAuth("login"));
["openRegister","heroRegister"].forEach(id=>document.getElementById(id).onclick=()=>openAuth("register"));
document.getElementById("closeModal").onclick=closeAuth;
modal.addEventListener("click",e=>{if(e.target===modal)closeAuth()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeAuth()});
form.addEventListener("submit",async e=>{e.preventDefault();const username=document.getElementById("username").value.trim().toLowerCase();const password=document.getElementById("password").value;const displayName=nameInput.value.trim();if(!/^[a-z0-9_]{3,24}$/.test(username)){showMessage("Никнейм: 3–24 символа, латинские буквы, цифры и _.");return}if(password.length<10){showMessage("Пароль должен содержать минимум 10 символов.");return}if(mode==="register"&&!displayName){showMessage("Укажи имя, которое будут видеть другие.");return}if(!API_BASE_URL){showMessage("Сервер пока не подключён. Это интерфейс сайта — регистрация станет доступна после запуска API.");return}submit.disabled=true;submit.textContent="Подключаемся…";try{const endpoint=mode==="register"?"/auth/register":"/auth/login";const payload={username,password};if(mode==="register")payload.displayName=displayName;const response=await fetch(API_BASE_URL+endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw new Error(data.error||"Не удалось выполнить запрос.");sessionStorage.setItem("dalmagram_token",data.token);sessionStorage.setItem("dalmagram_user",JSON.stringify(data.user));showMessage(mode==="register"?"Аккаунт создан!":"Вход выполнен!",true);setTimeout(()=>{closeAuth();toast("Аккаунт готов. Следующий этап — подключение чатов.");},900)}catch(err){showMessage(err.message)}finally{submit.disabled=false;submit.innerHTML=mode==="register"?"Создать аккаунт <span>→</span>":"Войти <span>→</span>"}});
function showMessage(text,success=false){message.textContent=text;message.className="form-message"+(success?" success":"")}
function toast(text){const el=document.getElementById("toast");el.textContent=text;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3200)}
document.getElementById("privacyLink").onclick=e=>{e.preventDefault();toast("Политика конфиденциальности будет опубликована до запуска регистрации.");};
