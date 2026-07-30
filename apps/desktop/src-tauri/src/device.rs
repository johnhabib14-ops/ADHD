use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct DeviceInfo {
    pub operating_system: String,
    pub arch: String,
    pub family: String,
    pub device_information: String,
}

pub fn collect_device_info() -> DeviceInfo {
    let operating_system = std::env::consts::OS.to_string();
    let arch = std::env::consts::ARCH.to_string();
    let family = std::env::consts::FAMILY.to_string();
    let device_information = format!("os={operating_system};arch={arch};family={family}");
    DeviceInfo {
        operating_system,
        arch,
        family,
        device_information,
    }
}
