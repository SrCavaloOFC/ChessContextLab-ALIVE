//! Headless integration-test runner; never substitutes the desktop/WebView2 qualification.
fn main() {
    if let Err(error) = ccl_alive::server_test() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}
