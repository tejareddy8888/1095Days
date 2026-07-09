package expo.modules.polarsensor

import android.util.Log
import com.polar.sdk.api.PolarBleApi
import com.polar.sdk.api.PolarBleApiCallback
import com.polar.sdk.api.PolarBleApiDefaultImpl
import com.polar.sdk.api.model.PolarDeviceInfo
import com.polar.sdk.api.model.PolarSensorSetting
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.Promise
import io.reactivex.rxjava3.android.schedulers.AndroidSchedulers
import io.reactivex.rxjava3.disposables.Disposable
import java.util.UUID

class PolarSensorModule : Module() {
  private lateinit var api: PolarBleApi
  private val disposables = mutableMapOf<String, Disposable>()
  private var searchDisposable: Disposable? = null
  private val lastBattery = mutableMapOf<String, Int>()

  override fun definition() = ModuleDefinition {
    Name("PolarSensor")

    Events("onDeviceFound", "onConnected", "onDisconnected", "onHr", "onAcc", "onBattery")

    OnCreate {
      val context = appContext.reactContext ?: return@OnCreate
      api = PolarBleApiDefaultImpl.defaultImplementation(
        context,
        setOf(
          PolarBleApi.PolarBleSdkFeature.FEATURE_HR,
          PolarBleApi.PolarBleSdkFeature.FEATURE_BATTERY_INFO,
          PolarBleApi.PolarBleSdkFeature.FEATURE_POLAR_ONLINE_STREAMING,
          PolarBleApi.PolarBleSdkFeature.FEATURE_DEVICE_INFO
        )
      )
      api.setApiCallback(object : PolarBleApiCallback() {
        override fun blePowerStateChanged(powered: Boolean) {}
        override fun deviceConnected(polarDeviceInfo: PolarDeviceInfo) {
          sendEvent("onConnected", mapOf("deviceId" to polarDeviceInfo.deviceId))
        }
        override fun deviceConnecting(polarDeviceInfo: PolarDeviceInfo) {}
        override fun deviceDisconnected(polarDeviceInfo: PolarDeviceInfo) {
          sendEvent("onDisconnected", mapOf("deviceId" to polarDeviceInfo.deviceId))
        }
        override fun batteryLevelReceived(identifier: String, level: Int) {
          lastBattery[identifier] = level
          sendEvent("onBattery", mapOf("deviceId" to identifier, "level" to level))
        }
        override fun disInformationReceived(identifier: String, uuid: UUID, value: String) {}
      })
    }

    Function("startScan") {
      searchDisposable?.dispose()
      searchDisposable = api.searchForDevice()
        .observeOn(AndroidSchedulers.mainThread())
        .subscribe(
          { info ->
            sendEvent("onDeviceFound", mapOf("id" to info.deviceId, "name" to info.name))
          },
          { error -> Log.e("PolarSensor", "Scan error", error) }
        )
    }

    Function("stopScan") {
      searchDisposable?.dispose()
      searchDisposable = null
    }

    AsyncFunction("connect") { deviceId: String, promise: Promise ->
      try {
        api.connectToDevice(deviceId)
        promise.resolve(null)
      } catch (e: Exception) {
        promise.reject("connect_failed", e.message, e)
      }
    }

    AsyncFunction("disconnect") { deviceId: String, promise: Promise ->
      try {
        api.disconnectFromDevice(deviceId)
        promise.resolve(null)
      } catch (e: Exception) {
        promise.reject("disconnect_failed", e.message, e)
      }
    }

    AsyncFunction("startHrStream") { deviceId: String, promise: Promise ->
      disposables["hr_$deviceId"] = api.startHrStreaming(deviceId)
        .observeOn(AndroidSchedulers.mainThread())
        .subscribe(
          { data ->
            val sample = data.samples.firstOrNull()
            if (sample != null) {
              sendEvent("onHr", mapOf(
                "deviceId" to deviceId,
                "bpm" to sample.hr,
                "rrMs" to sample.rrsMs
              ))
            }
          },
          { error -> Log.e("PolarSensor", "HR Stream error", error) }
        )
      promise.resolve(null)
    }

    AsyncFunction("startAccStream") { deviceId: String, sampleRate: Int, range: Int, promise: Promise ->
      val settings = mapOf(
        PolarSensorSetting.SettingType.SAMPLE_RATE to sampleRate,
        PolarSensorSetting.SettingType.RESOLUTION to 16,
        PolarSensorSetting.SettingType.RANGE to range,
        PolarSensorSetting.SettingType.CHANNELS to 3
      )
      val sensorSetting = PolarSensorSetting(settings)
      disposables["acc_$deviceId"] = api.startAccStreaming(deviceId, sensorSetting)
        .observeOn(AndroidSchedulers.mainThread())
        .subscribe(
          { data ->
            val samples = data.samples.map { s ->
              mapOf("x" to s.x, "y" to s.y, "z" to s.z, "timeStamp" to s.timeStamp)
            }
            sendEvent("onAcc", mapOf("deviceId" to deviceId, "samples" to samples))
          },
          { error -> Log.e("PolarSensor", "ACC Stream error", error) }
        )
      promise.resolve(null)
    }

    AsyncFunction("stopStreams") { deviceId: String, promise: Promise ->
      disposables["hr_$deviceId"]?.dispose()
      disposables["acc_$deviceId"]?.dispose()
      promise.resolve(null)
    }

    AsyncFunction("getBatteryLevel") { deviceId: String, promise: Promise ->
      promise.resolve(lastBattery[deviceId] ?: 0)
    }
  }
}
