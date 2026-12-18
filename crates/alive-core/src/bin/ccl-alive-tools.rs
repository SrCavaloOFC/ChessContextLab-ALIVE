fn main() {
    if let Err(e) = ccl_alive::run_cli(&std::env::args().collect::<Vec<_>>()) {
        eprintln!("{e}");
        std::process::exit(1);
    }
}
