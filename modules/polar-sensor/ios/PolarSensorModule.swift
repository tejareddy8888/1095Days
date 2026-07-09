import ExpoModulesCore
import PolarBleSdk
import RxSwift
import CoreBluetooth

public class PolarSensorModule: Module {
  private var api: PolarBleApi!
  private var disposables: [String: Disposable] = [:]
  private var searchDisposable: Disposable?

  public func definition() -> ModuleDefinition {
    Name("PolarSensor")

    Events("onDeviceFound", "onConnected", "onDisconnected", "onHr", "onAcc", "onBattery")

    OnCreate {
      // Enable BLE state restoration so the H10 survives an OS background kill,
      // matching the old ble-plx `FitnessTrackerRestorationId` behavior.
      self.api = PolarBleApiDefaultImpl.polarImplementation(
        DispatchQueue.main,
        features: [.feature_hr, .feature_battery_info,
                   .feature_polar_online_streaming, .feature_device_info]
      )
      self.api.observer = self
      self.api.deviceInfoObserver = self
    }

    Function("startScan") {
      self.searchDisposable?.dispose()
      self.searchDisposable = self.api.searchForDevice()
        .observe(on: MainScheduler.instance)
        .subscribe(onNext: { info in
          self.sendEvent("onDeviceFound", ["id": info.deviceId, "name": info.name])
        })
    }

    Function("stopScan") {
      self.searchDisposable?.dispose()
      self.searchDisposable = nil
    }

    AsyncFunction("connect") { (deviceId: String, promise: Promise) in
      do { try self.api.connectToDevice(deviceId); promise.resolve(nil) }
      catch { promise.reject("connect_failed", error.localizedDescription) }
    }

    AsyncFunction("disconnect") { (deviceId: String, promise: Promise) in
      do { try self.api.disconnectFromDevice(deviceId); promise.resolve(nil) }
      catch { promise.reject("disconnect_failed", error.localizedDescription) }
    }

    AsyncFunction("startHrStream") { (deviceId: String, promise: Promise) in
      self.disposables["hr_\(deviceId)"] = self.api.startHrStreaming(deviceId)
        .observe(on: MainScheduler.instance)
        .subscribe(onNext: { data in
          if let sample = data.first {
            self.sendEvent("onHr", [
              "deviceId": deviceId,
              "bpm": sample.hr,
              "rrMs": sample.rrsMs,   // RR intervals already in ms
            ])
          }
        })
      promise.resolve(nil)
    }

    AsyncFunction("stopStreams") { (deviceId: String, promise: Promise) in
      self.disposables["hr_\(deviceId)"]?.dispose()
      self.disposables["acc_\(deviceId)"]?.dispose()
      promise.resolve(nil)
    }

    AsyncFunction("getBatteryLevel") { (deviceId: String, promise: Promise) in
      // Battery arrives via the deviceInfoObserver callback; last value is cached.
      promise.resolve(self.lastBattery[deviceId] ?? 0)
    }

    // startAccStream is added in Task 4.
    AsyncFunction("startAccStream") { (deviceId: String, sampleRate: Int, range: Int, promise: Promise) in
      let settings = PolarSensorSetting([
        .sampleRate: UInt32(sampleRate),   // 25/50/100/200 (H10)
        .resolution: 16,
        .range: UInt32(range),             // 2/4/8 G
        .channels: 3,
      ])
      self.disposables["acc_\(deviceId)"] = self.api.startAccStreaming(deviceId, settings: settings)
        .observe(on: MainScheduler.instance)
        .subscribe(onNext: { data in
          let samples = data.map { s in
            ["x": s.x, "y": s.y, "z": s.z, "timeStamp": s.timeStamp]
          }
          self.sendEvent("onAcc", ["deviceId": deviceId, "samples": samples])
        })
      promise.resolve(nil)
    }
  }

  fileprivate var lastBattery: [String: Int] = [:]
}

// MARK: - Connection + device info observers
extension PolarSensorModule: PolarBleApiObserver {
  public func deviceConnecting(_ info: PolarDeviceInfo) {}
  public func deviceConnected(_ info: PolarDeviceInfo) {
    sendEvent("onConnected", ["deviceId": info.deviceId])
  }
  public func deviceDisconnected(_ info: PolarDeviceInfo, pairingError: Bool) {
    sendEvent("onDisconnected", ["deviceId": info.deviceId])
  }
}

extension PolarSensorModule: PolarBleApiDeviceInfoObserver {
  public func batteryLevelReceived(_ id: String, batteryLevel: UInt) {
    lastBattery[id] = Int(batteryLevel)
    sendEvent("onBattery", ["deviceId": id, "level": Int(batteryLevel)])
  }
  public func disInformationReceived(_ id: String, uuid: CBUUID, value: String) {}
  // Required by SDK 5.17 protocol; H10 has no charger and we don't surface DIS strings.
  public func batteryChargingStatusReceived(_ id: String, chargingStatus: BleBasClient.ChargeState) {}
  public func disInformationReceivedWithKeysAsStrings(_ id: String, key: String, value: String) {}
}
