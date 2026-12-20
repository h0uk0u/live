#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use tauri::{Manager,Emitter,menu::{Menu,MenuItem},tray::TrayIconBuilder};
use tauri_plugin_autostart::ManagerExt;
use std::sync::Mutex;
fn recover(w:&tauri::WebviewWindow){
    if w.set_ignore_cursor_events(false).is_ok(){let _=w.emit("action","input");}
    let _=w.center();
    let _=w.show();
    let _=w.set_focus();
}
fn main(){
    tauri::Builder::default()
    .invoke_handler(tauri::generate_handler![chat_post, public_settings])
    .plugin(tauri_plugin_single_instance::init(|app,_,_|{
        if let Some(w)=app.get_webview_window("main"){recover(&w);}
    }))
    .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
    .setup(|app|{
        let menu=Menu::new(app)?;
        for (id,label) in [
            ("chat","会話する"),("recover","中央に戻す・操作を有効化"),("visible","表示 / 非表示"),
            ("pass","クリック透過を有効化"),("input","クリック透過を解除"),
            ("top","最前面を切替"),("size","サイズを変更"),("swords","双剣を切替"),
            ("adjust","キャラ調整"),("room","部屋表示 / 透過常駐"),("pose","表情を変更"),("breaks","休憩のお知らせを変更"),
            ("voice","読み上げを切替"),("login","ログイン時の起動を切替"),("exit","終了")
        ] {menu.append(&MenuItem::with_id(app,id,label,true,None::<&str>)?)?;}
        let size=Mutex::new(1usize);
        TrayIconBuilder::new().icon(tauri::image::Image::from_bytes(include_bytes!("../icons/icon.png"))?)
        .tooltip("Souka Desktop ｜ 右クリックで操作").menu(&menu).show_menu_on_left_click(true)
        .on_menu_event(move |app,event|{
            let Some(w)=app.get_webview_window("main") else{return};
            let id=event.id.as_ref();
            let result=match id {
                "exit"=>{app.exit(0);return},
                "visible"=>if w.is_visible().unwrap_or(false){w.hide()}else{w.show()},
                "recover"=>{recover(&w);return},
                "pass"|"input"=>w.set_ignore_cursor_events(id=="pass").and_then(|_|w.emit("action",id)),
                "chat"=>{let _=w.show();let _=w.set_focus();w.emit("action","chat")},
                "top"=>w.set_always_on_top(!w.is_always_on_top().unwrap_or(true)),
                "size"=>{
                    let mut n=size.lock().unwrap(); *n=(*n+1)%3;
                    let (x,y)=[(270.,365.),(370.,480.),(510.,640.)][*n];
                    w.set_size(tauri::LogicalSize::new(x,y))
                },
                "login"=>{
                    let a=app.autolaunch();
                    let msg=match a.is_enabled().and_then(|on| if on{a.disable().map(|_|false)}else{a.enable().map(|_|true)}){
                        Ok(true)=>"自動起動を有効にしました",Ok(false)=>"自動起動を解除しました",Err(_)=>"自動起動を変更できませんでした"
                    };
                    let _=w.show();w.emit("notice",msg)
                },
                _=>{let _=w.show();w.emit("action",id)}
            };
            if result.is_err(){let _=w.emit("notice","操作できませんでした");}
        }).build(app)?;
        Ok(())
    })
    .on_window_event(|w,e|if let tauri::WindowEvent::CloseRequested{api,..}=e{api.prevent_close();let _=w.hide();})
    .run(tauri::generate_context!()).expect("Souka startup failed");
}

#[tauri::command]
async fn chat_post(endpoint: String, payload: serde_json::Value) -> Result<serde_json::Value, String> {
    let url = reqwest::Url::parse(&endpoint).map_err(|_| "url")?;
    let local = matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"));
    if !(url.scheme() == "https" || (url.scheme() == "http" && local))
        || !url.username().is_empty() || url.password().is_some()
        || url.query().is_some() || url.fragment().is_some() {
        return Err("invalid endpoint".into());
    }
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(10))
        .build().map_err(|_| "client")?;
    let mut response = client.post(url).json(&payload).send().await.map_err(|_| "network")?;
    if !response.status().is_success() { return Err("status".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "body")? {
        if bytes.len() + chunk.len() > 524288 {return Err("size".into());}
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "json".into())
}

#[tauri::command]
async fn public_settings() -> Result<serde_json::Value, String> {
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(5))
        .build().map_err(|_| "client")?;
    let mut response = client.get("https://h0uk0u.github.io/live/settings.json")
        .send().await.map_err(|_| "network")?;
    if !response.status().is_success() { return Err("status".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "body")? {
        if bytes.len() + chunk.len() > 65536 { return Err("size".into()); }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "json".into())
}
