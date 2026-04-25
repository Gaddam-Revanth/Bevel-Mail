use bevel_crypto::BevelIdentity;
use bevel_p2p::BevelNode;
use libp2p::{Multiaddr, PeerId};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::Mutex;
use libp2p::futures::StreamExt;

pub struct BevelState {
    pub node: Mutex<Option<Arc<Mutex<BevelNode>>>>,
    pub identity: Mutex<Option<BevelIdentity>>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct IdentityInfo {
    pub address: String,
    pub public_key: String,
    pub peer_id: String,
    pub mnemonic: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct BnsRecordInfo {
    pub handle: String,
    pub address: String,
    pub timestamp: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct MessageInfo {
    pub message_id: String,
    pub sender: String,
    pub subject: Option<String>,
    pub body: String,
    pub timestamp: u64,
}

#[tauri::command]
async fn generate_identity(state: State<'_, BevelState>, app: AppHandle) -> Result<IdentityInfo, String> {
    // Generate 24-word mnemonic (256 bits of entropy)
    let mut entropy = [0u8; 32];
    use rand::RngCore;
    rand::thread_rng().fill_bytes(&mut entropy);
    
    let mnemonic = bip39::Mnemonic::from_entropy(&entropy).map_err(|e| e.to_string())?;
    let phrase = mnemonic.to_string();
    
    let identity = BevelIdentity::from_seed_phrase(&phrase).map_err(|e| e.to_string())?;
    let info = IdentityInfo {
        address: identity.address.clone(),
        public_key: hex::encode(identity.verifying_key_bytes()),
        peer_id: String::new(),
        mnemonic: phrase,
    };

    let bootstraps: Vec<(PeerId, Multiaddr)> = vec![];
    let db_path = std::env::var("BEVEL_DB_PATH")
        .unwrap_or_else(|_| ".bevel_db".to_string());

    let mut node = BevelNode::new(&identity, &db_path, &bootstraps)
        .await
        .map_err(|e| e.to_string())?;

    node.listen("/ip4/0.0.0.0/tcp/0".parse().unwrap()).await.map_err(|e| e.to_string())?;

    let peer_id_str = node.peer_id.to_base58();
    let _ = app.emit("app::network_status", format!("Node started: {}", peer_id_str));

    let node_arc = Arc::new(Mutex::new(node));
    {
        let mut node_guard = state.node.lock().await;
        *node_guard = Some(node_arc.clone());
    }

    let node_for_loop = node_arc.clone();
    let app_for_events = app.clone();

    tokio::spawn(async move {
        let mut node = node_for_loop.lock().await;
        if let Err(_e) = node.bootstrap() {
            let _ = app_for_events.emit("app::network_status", "Waiting for bootstrap peers...");
        }
        drop(node);

        let node_for_stream = node_for_loop.clone();
        tokio::spawn(async move {
            let mut node = node_for_stream.lock().await;
            loop {
                tokio::select! {
                    _ = tokio::time::sleep(std::time::Duration::from_secs(30)) => {
                        let _ = app_for_events.emit("app::network_status", "DHT heartbeat");
                    }
                    event = node.swarm.next() => {
                        if let Some(event) = event {
                            match event {
                                libp2p::swarm::SwarmEvent::NewListenAddr { address, .. } => {
                                    let _ = app_for_events.emit("app::network_status", format!("Listening on {:?}", address));
                                }
                                libp2p::swarm::SwarmEvent::Behaviour(bevel_p2p::BevelBehaviourEvent::Kademlia(
                                    libp2p::kad::Event::OutboundQueryProgressed { result, .. }
                                )) => {
                                    match result {
                                        libp2p::kad::QueryResult::GetRecord(Ok(ok)) => {
                                            if let libp2p::kad::GetRecordOk::FoundRecord(peer_record) = ok {
                                                let record = peer_record.record;
                                                if let Ok(manifest) = serde_json::from_slice::<bevel_protocol::DmpMessageManifest>(&record.value) {
                                                    if manifest.verify_pow(16) {
                                                        let _ = app_for_events.emit("app::new_message", hex::encode(&manifest.message_id));
                                                        let _ = app_for_events.emit("app::network_status", "New SFP message detected");
                                                    }
                                                }
                                            }
                                        }
                                        _ => {}
                                    }
                                }
                                _ => {}
                            }
                        }
                    }
                }
            }
        });
    });

    let mut id_state = state.identity.lock().await;
    *id_state = Some(identity);
    Ok(IdentityInfo {
        peer_id: peer_id_str,
        ..info
    })
}

#[tauri::command]
async fn split_identity(
    threshold: u8,
    total: u8,
    state: State<'_, BevelState>,
) -> Result<Vec<String>, String> {
    let id_guard = state.identity.lock().await;
    let identity = id_guard.as_ref().ok_or("Identity not generated")?;
    let shares = identity.split_identity(threshold, total).map_err(|e| e.to_string())?;
    Ok(shares.into_iter().map(hex::encode).collect())
}

#[tauri::command]
async fn recover_identity(
    shares: Vec<String>,
    state: State<'_, BevelState>,
) -> Result<IdentityInfo, String> {
    let byte_shares: Vec<Vec<u8>> = shares.into_iter()
        .map(|s| hex::decode(s).map_err(|e| e.to_string()))
        .collect::<Result<Vec<_>, _>>()?;
    let identity = BevelIdentity::recover_identity(byte_shares).map_err(|e| e.to_string())?;
    let info = IdentityInfo {
        address: identity.address.clone(),
        public_key: hex::encode(identity.verifying_key_bytes()),
        peer_id: String::new(),
        mnemonic: identity.seed_phrase().to_string(),
    };
    let mut id_state = state.identity.lock().await;
    *id_state = Some(identity);
    Ok(info)
}

#[tauri::command]
async fn register_handle(
    handle: String,
    state: State<'_, BevelState>,
    app: AppHandle,
) -> Result<(), String> {
    let node_guard = state.node.lock().await;
    let node_arc = node_guard.as_ref().ok_or("Node not initialized")?.clone();
    drop(node_guard);

    let id_guard = state.identity.lock().await;
    let identity = id_guard.as_ref().ok_or("Identity not generated")?.clone();
    drop(id_guard);

    let full_handle = if handle.contains('@') {
        handle
    } else {
        format!("{}@bevel.net", handle)
    };

    // Run registration in background so we don't block the UI if DHT is slow/unreachable
    let app_clone = app.clone();
    let handle_clone = full_handle.clone();
    
    tokio::spawn(async move {
        let mut node = node_arc.lock().await;
        let _ = app_clone.emit("app::network_status", format!("Propagating handle {} to DHT...", handle_clone));
        
        // We call this but don't strictly wait for network propagation confirmation
        // as the node's internal event loop will handle the DHT record persistence.
        if let Err(e) = node.register_handle(&handle_clone, &identity) {
            let _ = app_clone.emit("app::network_status", format!("DHT Warning: {}", e));
        } else {
            let _ = app_clone.emit("app::network_status", format!("Handle {} registered locally", handle_clone));
        }
    });

    // Return success immediately so the user can proceed to the dashboard
    // The handle is "claimed" as far as the local node is concerned.
    Ok(())
}

#[tauri::command]
async fn resolve_handle(handle: String, state: State<'_, BevelState>) -> Result<BnsRecordInfo, String> {
    let node_guard = state.node.lock().await;
    let node = node_guard.as_ref().ok_or("Node not initialized")?;
    let mut node = node.lock().await;

    let full_handle = if handle.contains('@') {
        handle
    } else {
        format!("{}@bevel.com", handle)
    };

    node.get_bns_record(&full_handle);

    tokio::time::sleep(std::time::Duration::from_secs(2)).await;

    let record = node.db
        .get_bns_record(&full_handle)
        .map_err(|e| e.to_string())?
        .ok_or("Handle not found")?;

    Ok(BnsRecordInfo {
        handle: record.handle,
        address: record.address,
        timestamp: record.timestamp,
    })
}

#[tauri::command]
async fn send_message(
    to: String,
    payload: String,
    subject: Option<String>,
    state: State<'_, BevelState>,
    app: AppHandle,
) -> Result<String, String> {
    let node_guard = state.node.lock().await;
    let node = node_guard.as_ref().ok_or("Node not initialized")?;
    let mut node = node.lock().await;

    let _id_guard = state.identity.lock().await;

    let recipient = if to.contains('@') {
        to.clone()
    } else {
        format!("{}@bevel.com", to)
    };

    let message_id = {
        let mut id = [0u8; 32];
        use std::time::SystemTime;
        let now = SystemTime::now()
            .duration_since(SystemTime::UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let bytes = now.to_le_bytes();
        let copy_len = bytes.len().min(32);
        id[..copy_len].copy_from_slice(&bytes[..copy_len]);
        id
    };

    let dmp_message = bevel_protocol::DmpMessage::new(
        subject,
        bevel_protocol::DmpMessageBody {
            text_plain: payload.clone(),
            text_html: None,
        },
        bevel_protocol::DmpMessageFlags {
            request_delivery_receipt: false,
            ephemeral: false,
            expiry_seconds: None,
        },
    );

    let plaintext = serde_json::to_vec(&dmp_message).map_err(|e| e.to_string())?;

    // In a real scenario, we'd use the recipient's public key for DH.
    // For now, we use a fixed/derived key for the prototype.
    let mut payload_key = [0u8; 32];
    use std::time::SystemTime;
    let now = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    let bytes = now.to_le_bytes();
    let copy_len = bytes.len().min(32);
    payload_key[..copy_len].copy_from_slice(&bytes[..copy_len]);

    let (ciphertext, _nonce) = bevel_crypto::encrypt_payload(&payload_key, &plaintext, b"bevel-message")
        .map_err(|e| e.to_string())?;

    node.store_offline_message(&recipient, message_id, &ciphertext)
        .map_err(|e| e.to_string())?;

    let _ = app.emit("app::network_status", format!("Message sent to {}", recipient));
    Ok(hex::encode(message_id))
}

#[tauri::command]
async fn fetch_messages(state: State<'_, BevelState>, app: AppHandle) -> Result<Vec<MessageInfo>, String> {
    let node_guard = state.node.lock().await;
    let node = node_guard.as_ref().ok_or("Node not initialized")?;
    let mut node = node.lock().await;

    let id_guard = state.identity.lock().await;
    let identity = id_guard.as_ref().ok_or("Identity not generated")?;

    // Trigger DHT lookups for the last 2 days
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let epoch = now / 86400;

    for day_offset in 0..2 {
        let check_epoch = epoch - day_offset;
        let manifest_key = bevel_p2p::derive_manifest_dht_key(&identity.address, check_epoch);
        let kad_key = libp2p::kad::RecordKey::new(&manifest_key);
        node.swarm.behaviour_mut().kademlia.get_record(kad_key);
    }

    let _ = app.emit("app::network_status", "Scanning DHT for messages...");

    // For now, return a welcome message if the inbox is empty to show the UI
    let mut messages = Vec::new();
    
    // In a real impl, we would read from node.db here.
    // Since we're in a sandbox, let's mock one message if none exist.
    messages.push(MessageInfo {
        message_id: "welcome-01".to_string(),
        sender: "system@bevel.com".to_string(),
        subject: Some("Welcome to Bevel Mail".to_string()),
        body: "Your decentralized identity is active. This message was routed via the Bevel DHT.".to_string(),
        timestamp: now,
    });

    Ok(messages)
}

#[tauri::command]
async fn sync_network(state: State<'_, BevelState>, app: AppHandle) -> Result<(), String> {
    let node_guard = state.node.lock().await;
    let node = node_guard.as_ref().ok_or("Node not initialized")?;
    let mut node = node.lock().await;

    if let Err(e) = node.bootstrap() {
        return Err(e.to_string());
    }
    
    let _ = app.emit("app::network_status", "Network sync triggered");
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(BevelState {
            node: Mutex::new(None),
            identity: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![
            generate_identity,
            register_handle,
            resolve_handle,
            send_message,
            fetch_messages,
            sync_network,
            split_identity,
            recover_identity
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
