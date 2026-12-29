#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    #[cfg(target_os = "windows")]
    {
        if std::env::var_os("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").is_none() {
            std::env::set_var(
                "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
                "--js-flags=--max-old-space-size=96 --renderer-process-limit=1 --disable-background-networking --disable-component-update --disable-domain-reliability --disk-cache-size=16777216",
            );
        }
    }
    sky_launcher_lib::run()
}
