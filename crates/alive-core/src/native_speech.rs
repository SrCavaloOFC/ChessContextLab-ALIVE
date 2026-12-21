//! Native offline speech to PCM. This never changes system volume or opens a microphone.
use super::*;
use std::path::Path;

#[derive(Clone, serde::Serialize)]
pub struct Voice {
    pub id: String,
    pub name: String,
    pub language: String,
    pub gender: String,
}

#[cfg(windows)]
mod sapi {
    use super::*;
    use windows::{
        core::{w, Interface, GUID, PCWSTR, PWSTR},
        Win32::{
            Media::{Audio::WAVEFORMATEX, Speech::*},
            System::Com::*,
        },
    };
    struct Apartment;
    impl Apartment {
        fn new() -> Result<Self> {
            unsafe {
                CoInitializeEx(None, COINIT_MULTITHREADED)
                    .ok()
                    .map_err(error)?;
            }
            Ok(Self)
        }
    }
    impl Drop for Apartment {
        fn drop(&mut self) {
            unsafe {
                CoUninitialize();
            }
        }
    }
    fn wide(text: &str) -> Vec<u16> {
        text.encode_utf16().chain(Some(0)).collect()
    }
    unsafe fn take_string(ptr: PWSTR) -> String {
        if ptr.is_null() {
            return String::new();
        }
        let text = unsafe { ptr.to_string() }.unwrap_or_default();
        unsafe {
            CoTaskMemFree(Some(ptr.0.cast()));
        }
        text
    }
    unsafe fn tokens() -> Result<Vec<(Voice, ISpObjectToken)>> {
        let category: ISpObjectTokenCategory =
            unsafe { CoCreateInstance(&SpObjectTokenCategory, None, CLSCTX_INPROC_SERVER) }
                .map_err(error)?;
        unsafe { category.SetId(SPCAT_VOICES, false) }
            .map_err(|e| format!("Abrir categoria de vozes SAPI: {e}"))?;
        let items = unsafe { category.EnumTokens(PCWSTR::null(), PCWSTR::null()) }
            .map_err(|e| format!("Enumerar vozes SAPI: {e}"))?;
        let mut result = vec![];
        loop {
            let mut fetched = 0;
            let mut item = None;
            unsafe { items.Next(1, &mut item, Some(&mut fetched)) }
                .map_err(|e| format!("Ler próxima voz SAPI: {e}"))?;
            if fetched == 0 {
                break;
            }
            let token = item.ok_or("Token de voz ausente.")?;
            let id = unsafe {
                take_string(
                    token
                        .GetId()
                        .map_err(|e| format!("Ler identificador da voz SAPI: {e}"))?,
                )
            };
            let name = unsafe {
                take_string(
                    token
                        .GetStringValue(PCWSTR::null())
                        .map_err(|e| format!("Ler nome da voz SAPI: {e}"))?,
                )
            };
            let attributes = unsafe { token.OpenKey(w!("Attributes")) }
                .map_err(|e| format!("Ler atributos da voz SAPI: {e}"))?;
            let language = unsafe {
                attributes
                    .GetStringValue(w!("Language"))
                    .map(|p| take_string(p))
            }
            .unwrap_or_default();
            let gender = unsafe {
                attributes
                    .GetStringValue(w!("Gender"))
                    .map(|p| take_string(p))
            }
            .unwrap_or_default();
            let language = match language
                .split(';')
                .next()
                .unwrap_or("")
                .to_lowercase()
                .as_str()
            {
                "416" => "pt-BR".into(),
                "409" => "en-US".into(),
                other => format!("LCID-{other}"),
            };
            result.push((
                Voice {
                    id,
                    name,
                    language,
                    gender,
                },
                token,
            ));
        }
        Ok(result)
    }
    #[derive(Default)]
    struct Captured {
        pcm: Vec<u8>,
        events: Vec<SPEVENT>,
    }
    #[windows::core::implement(ISpTTSEngineSite)]
    struct EngineSite {
        captured: Arc<Mutex<Captured>>,
        rate: i32,
        deadline: std::time::Instant,
    }
    fn failure(message: &str) -> windows::core::Error {
        windows::core::Error::new(windows::core::HRESULT(0x80004005u32 as i32), message)
    }
    impl ISpEventSink_Impl for EngineSite_Impl {
        fn AddEvents(&self, events: *const SPEVENT, count: u32) -> windows::core::Result<()> {
            if count == 0 {
                return Ok(());
            }
            if events.is_null() || count > 8192 {
                return Err(failure("Invalid speech events"));
            }
            // The installed SAPI engine provides count valid SPEVENT records by COM contract.
            let events = unsafe { std::slice::from_raw_parts(events, count as usize) };
            let mut c = self
                .captured
                .lock()
                .map_err(|_| failure("Speech event lock"))?;
            if c.events.len() + events.len() > 32768 {
                return Err(failure("Speech event limit"));
            }
            c.events.extend(
                events
                    .iter()
                    .filter(|e| matches!(e._bitfield & 0xffff, 5 | 7))
                    .copied(),
            );
            Ok(())
        }
        fn GetEventInterest(&self, interest: *mut u64) -> windows::core::Result<()> {
            if interest.is_null() {
                return Err(failure("Missing event interest"));
            }
            unsafe {
                *interest = (1u64 << SPEI_WORD_BOUNDARY.0)
                    | (1u64 << SPEI_SENTENCE_BOUNDARY.0)
                    | (1u64 << SPEI_RESERVED1.0)
                    | (1u64 << SPEI_RESERVED2.0);
            }
            Ok(())
        }
    }
    impl ISpTTSEngineSite_Impl for EngineSite_Impl {
        fn GetActions(&self) -> u32 {
            if std::time::Instant::now() > self.deadline {
                SPVES_ABORT.0 as u32
            } else {
                0
            }
        }
        fn Write(&self, bytes: *const core::ffi::c_void, len: u32) -> windows::core::Result<u32> {
            if len == 0 {
                return Ok(0);
            }
            if bytes.is_null()
                || len > 32 * 1024 * 1024
                || std::time::Instant::now() > self.deadline
            {
                return Err(failure("Invalid or expired speech audio"));
            }
            let mut c = self
                .captured
                .lock()
                .map_err(|_| failure("Speech audio lock"))?;
            if c.pcm.len() + len as usize > 32 * 1024 * 1024 {
                return Err(failure("Speech audio limit"));
            }
            // The SAPI engine owns this readable buffer for the duration of Write.
            c.pcm.extend_from_slice(unsafe {
                std::slice::from_raw_parts(bytes.cast::<u8>(), len as usize)
            });
            Ok(len)
        }
        fn GetRate(&self) -> windows::core::Result<i32> {
            Ok(self.rate)
        }
        fn GetVolume(&self) -> windows::core::Result<u16> {
            Ok(100)
        }
        fn GetSkipInfo(
            &self,
            kind: *mut SPVSKIPTYPE,
            count: *mut i32,
        ) -> windows::core::Result<()> {
            if kind.is_null() || count.is_null() {
                return Err(failure("Missing skip output"));
            }
            unsafe {
                *kind = SPVST_SENTENCE;
                *count = 0;
            }
            Ok(())
        }
        fn CompleteSkip(&self, _count: i32) -> windows::core::Result<()> {
            Ok(())
        }
    }
    pub fn inventory() -> Result<(Vec<Voice>, Vec<Value>)> {
        let _apartment = Apartment::new()?;
        let mut available = vec![];
        let mut unavailable = vec![];
        for (voice, token) in unsafe { tokens() }? {
            // A registered token may point to missing voice data. Probe the
            // required export interface without speaking or opening a device.
            let mut raw = std::ptr::null_mut();
            let initialized = unsafe {
                token.CreateInstance(None, CLSCTX_INPROC_SERVER.0, &ISpTTSEngine::IID, &mut raw)
            };
            match initialized {
                Ok(()) if !raw.is_null() => {
                    // Successful CreateInstance transfers one owned COM reference.
                    let engine = unsafe { ISpTTSEngine::from_raw(raw) };
                    drop(engine);
                    available.push(voice);
                }
                result => {
                    let reason = result
                        .err()
                        .map(|error| format!("O motor da voz não iniciou: {error}"))
                        .unwrap_or_else(|| "A voz não oferece um motor SAPI exportável.".into());
                    unavailable.push(json!({"id":voice.id,"name":voice.name,"reason":reason}));
                }
            }
        }
        Ok((available, unavailable))
    }
    pub fn synthesize(text: &str, voice_id: &str, rate: f64, file: &Path) -> Result<Value> {
        if text.trim().is_empty()
            || text.len() > 20000
            || text.contains('\0')
            || !rate.is_finite()
            || !(0.6..=1.5).contains(&rate)
        {
            return Err("Texto ou velocidade de narração inválidos.".into());
        }
        let _apartment = Apartment::new()?;
        let available = unsafe { tokens() }?;
        let chosen = if voice_id.is_empty() {
            available
                .iter()
                .find(|(v, _)| v.language == "pt-BR")
                .or(available.first())
        } else {
            available.iter().find(|(v, _)| v.id == voice_id)
        }
        .ok_or(
            "Nenhuma voz local compatível está disponível. Escolha uma voz instalada no Windows.",
        )?;
        let mut raw = std::ptr::null_mut();
        unsafe {
            chosen
                .1
                .CreateInstance(None, CLSCTX_INPROC_SERVER.0, &ISpTTSEngine::IID, &mut raw)
        }
        .map_err(|e| format!("Instanciar motor da voz {}: {e}", chosen.0.name))?;
        if raw.is_null() {
            return Err("A voz não forneceu um motor SAPI.".into());
        }
        // CreateInstance transfers one owned COM reference of the requested interface.
        let engine = unsafe { ISpTTSEngine::from_raw(raw) };
        let requested = WAVEFORMATEX {
            wFormatTag: 1,
            nChannels: 1,
            nSamplesPerSec: 22050,
            nAvgBytesPerSec: 44100,
            nBlockAlign: 2,
            wBitsPerSample: 16,
            cbSize: 0,
        };
        let wave_format = GUID::from_u128(0xc31adbae_527f_4ff5_a230_f62bb61ff70c);
        let mut actual_guid = GUID::zeroed();
        let mut actual_ptr = std::ptr::null_mut();
        unsafe {
            engine.GetOutputFormat(&wave_format, &requested, &mut actual_guid, &mut actual_ptr)
        }
        .map_err(|e| format!("Negociar formato da voz {}: {e}", chosen.0.name))?;
        if actual_ptr.is_null() {
            return Err("Formato de voz ausente.".into());
        }
        let format = unsafe { *actual_ptr };
        unsafe {
            CoTaskMemFree(Some(actual_ptr.cast()));
        }
        let byte_rate = format.nAvgBytesPerSec;
        if actual_guid != wave_format
            || format.wFormatTag != 1
            || format.wBitsPerSample != 16
            || byte_rate == 0
        {
            return Err("A voz não oferece PCM16 compatível.".into());
        }
        let input = wide(text);
        let captured = Arc::new(Mutex::new(Captured::default()));
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(30);
        let site: ISpTTSEngineSite = EngineSite {
            captured: captured.clone(),
            rate: ((rate - 1.) * 10.).round() as i32,
            deadline,
        }
        .into();
        let lang = match chosen.0.language.as_str() {
            "pt-BR" => 0x416,
            "en-US" => 0x409,
            other => {
                u16::from_str_radix(other.strip_prefix("LCID-").unwrap_or("0"), 16).unwrap_or(0)
            }
        };
        let fragment = SPVTEXTFRAG {
            pTextStart: PCWSTR(input.as_ptr()),
            ulTextLen: (input.len() - 1) as u32,
            State: SPVSTATE {
                eAction: SPVA_Speak,
                LangID: lang,
                RateAdj: ((rate - 1.) * 10.).round() as i32,
                Volume: 100,
                ..Default::default()
            },
            ..Default::default()
        };
        // Submit an explicit plain-text fragment, with no XML parser, filenames,
        // output device, microphone or system-volume interaction.
        unsafe { engine.Speak(0, &actual_guid, &format, &fragment, &site) }
            .map_err(|e| format!("Sintetizar com a voz {}: {e}", chosen.0.name))?;
        if std::time::Instant::now() > deadline {
            return Err(
                "A síntese excedeu o tempo limite; nenhum clipe parcial será usado.".into(),
            );
        }
        let c = captured.lock().map_err(error)?;
        let mut words = vec![];
        let mut sentences = vec![];
        for event in &c.events {
            // SPEVENTENUM: wParam is UTF-16 length and lParam is the source
            // position. Validate those offsets against the actual input buffer.
            let start = event.lParam.0.max(0) as usize;
            let len = event.wParam.0;
            let Some(end) = start.checked_add(len).filter(|end| *end < input.len()) else {
                continue;
            };
            if len == 0 {
                continue;
            }
            let mark = json!({"start":start,"length":len,"seconds":event.ullAudioStreamOffset as f64/byte_rate as f64,"text":String::from_utf16_lossy(&input[start..end])});
            if event._bitfield & 0xffff == SPEI_WORD_BOUNDARY.0 {
                words.push(mark);
            } else if event._bitfield & 0xffff == SPEI_SENTENCE_BOUNDARY.0 {
                sentences.push(mark);
            }
        }
        let pcm = &c.pcm;
        if pcm.is_empty() || pcm.len() > u32::MAX as usize - 36 {
            return Err("A voz não produziu áudio compatível.".into());
        }
        let mut wav = Vec::with_capacity(44 + pcm.len());
        wav.extend_from_slice(b"RIFF");
        wav.extend_from_slice(&(36 + pcm.len() as u32).to_le_bytes());
        wav.extend_from_slice(b"WAVEfmt ");
        wav.extend_from_slice(&16u32.to_le_bytes());
        wav.extend_from_slice(&format.wFormatTag.to_le_bytes());
        wav.extend_from_slice(&format.nChannels.to_le_bytes());
        wav.extend_from_slice(&format.nSamplesPerSec.to_le_bytes());
        wav.extend_from_slice(&format.nAvgBytesPerSec.to_le_bytes());
        wav.extend_from_slice(&format.nBlockAlign.to_le_bytes());
        wav.extend_from_slice(&format.wBitsPerSample.to_le_bytes());
        wav.extend_from_slice(b"data");
        wav.extend_from_slice(&(pcm.len() as u32).to_le_bytes());
        wav.extend_from_slice(pcm);
        let info = wave_info(&wav)?;
        let duration = info["duration_seconds"].as_f64().unwrap_or(0.);
        for marks in [&mut words, &mut sentences] {
            marks.retain(|mark| {
                mark["seconds"]
                    .as_f64()
                    .is_some_and(|seconds| seconds <= duration)
            });
            marks.sort_by(|a, b| {
                a["seconds"]
                    .as_f64()
                    .unwrap()
                    .total_cmp(&b["seconds"].as_f64().unwrap())
            });
        }
        if words.is_empty() {
            return Err(
                "Esta voz não forneceu marcações de palavras. Escolha outra voz nativa.".into(),
            );
        }
        std::fs::write(file, &wav).map_err(error)?;
        Ok(
            json!({"voice":chosen.0,"text":text,"rate":rate,"words":words,"sentences":sentences,"wave":info,"engine":"Windows SAPI TTSEngine","word_timing":"native_engine_stream_offsets","system_volume_changed":false,"microphone_used":false}),
        )
    }
}
pub fn inventory() -> Result<(Vec<Voice>, Vec<Value>)> {
    #[cfg(windows)]
    {
        sapi::inventory()
    }
    #[cfg(not(windows))]
    {
        Ok((vec![], vec![]))
    }
}
pub fn voices() -> Result<Vec<Voice>> {
    inventory().map(|(voices, _)| voices)
}
pub fn synthesize(text: &str, voice_id: &str, rate: f64, file: &Path) -> Result<Value> {
    #[cfg(windows)]
    {
        sapi::synthesize(text, voice_id, rate, file)
    }
    #[cfg(not(windows))]
    {
        let _ = (text, voice_id, rate, file);
        Err("Narração nativa disponível na edição Windows.".into())
    }
}
fn wave_info(bytes: &[u8]) -> Result<Value> {
    if bytes.len() < 44 || &bytes[..4] != b"RIFF" || &bytes[8..12] != b"WAVE" {
        return Err("Saída de voz não é WAV válido.".into());
    }
    let mut at = 12;
    let mut format = None;
    let mut data = None;
    while at + 8 <= bytes.len() {
        let len = u32::from_le_bytes(bytes[at + 4..at + 8].try_into().unwrap()) as usize;
        let end = (at + 8).checked_add(len).ok_or("WAV excede limite.")?;
        if end > bytes.len() {
            return Err("WAV incompleto.".into());
        }
        if &bytes[at..at + 4] == b"fmt " && len >= 16 {
            let value = &bytes[at + 8..end];
            format = Some((
                u16::from_le_bytes(value[0..2].try_into().unwrap()),
                u16::from_le_bytes(value[2..4].try_into().unwrap()),
                u32::from_le_bytes(value[4..8].try_into().unwrap()),
                u32::from_le_bytes(value[8..12].try_into().unwrap()),
                u16::from_le_bytes(value[14..16].try_into().unwrap()),
            ));
        } else if &bytes[at..at + 4] == b"data" {
            data = Some((len, &bytes[at + 8..end]));
        }
        at = end + (len & 1);
    }
    let (codec, channels, sample_rate, byte_rate, bits) = format.ok_or("Formato WAV ausente.")?;
    let (len, pcm) = data.ok_or("Áudio WAV ausente.")?;
    if codec != 1
        || !(1..=2).contains(&channels)
        || !(8000..=96000).contains(&sample_rate)
        || bits != 16
        || byte_rate != sample_rate * channels as u32 * 2
        || len == 0
        || len % 2 != 0
    {
        return Err("Formato de áudio de narração inesperado.".into());
    }
    let peak = pcm
        .chunks_exact(2)
        .map(|p| i16::from_le_bytes([p[0], p[1]]).unsigned_abs() as u32)
        .max()
        .unwrap_or(0);
    Ok(
        json!({"codec":"PCM","channels":channels,"sample_rate":sample_rate,"bits":bits,"data_bytes":len,"duration_seconds":len as f64/byte_rate as f64,"peak":peak}),
    )
}
#[cfg(all(test, windows))]
mod tests {
    use super::*;
    #[test]
    #[ignore = "requires an installed local Windows voice; explicit native qualification"]
    fn local_voice_produces_pcm_and_native_word_offsets() {
        let (voices, unavailable) = inventory().unwrap();
        assert!(voices
            .iter()
            .all(|voice| unavailable.iter().all(|item| item["id"] != voice.id)));
        let voice = voices
            .iter()
            .find(|v| v.language == "pt-BR")
            .or(voices.first())
            .expect("Install a local Windows voice for native speech qualification");
        let file = std::env::temp_dir().join(format!("ccl-native-voice-{}.wav", id()));
        let text = "O cavalo salta para f3. A dama dá xeque.";
        let result = synthesize(text, &voice.id, 1., &file).unwrap();
        if let Some(report) = std::env::var_os("CCL_SPEECH_REPORT") {
            std::fs::write(report,serde_json::to_vec_pretty(&json!({"status":"observed_before_assertions","voices":voices,"unavailable":unavailable,"clip":result,"file":file,"physical_playback_tested":false})).unwrap()).unwrap();
        }
        assert!(result["wave"]["peak"].as_u64().unwrap() > 0);
        assert!(result["wave"]["duration_seconds"].as_f64().unwrap() > 1.);
        let words = list(&result["words"]);
        assert!(words.len() >= 7);
        assert_eq!(words[0]["text"], "O");
        assert_eq!(words[1]["text"], "cavalo");
        let duration = result["wave"]["duration_seconds"].as_f64().unwrap();
        for pair in words.windows(2) {
            assert!(pair[0]["seconds"].as_f64().unwrap() <= pair[1]["seconds"].as_f64().unwrap());
        }
        assert!(words.last().unwrap()["seconds"].as_f64().unwrap() <= duration);
        assert!(words.last().unwrap()["seconds"].as_f64().unwrap() > duration * 0.5);
        if let Some(report) = std::env::var_os("CCL_SPEECH_REPORT") {
            std::fs::write(report,serde_json::to_vec_pretty(&json!({"status":"passed","voices":voices,"unavailable":unavailable,"clip":result,"file":file,"physical_playback_tested":false})).unwrap()).unwrap();
        }
    }
}
