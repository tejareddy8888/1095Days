require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'PolarSensor'
  s.version        = package['version']
  s.summary        = package['description']
  s.description    = 'A local React Native Expo module to interface with the Polar H10 heart rate sensor via BLE.'
  s.license        = 'MIT'
  s.author         = { 'Dokodo' => 'contact@dokodo.com' }
  s.homepage       = 'https://github.com/dokodo/Dokodo'
  s.platforms      = { :ios => '13.0', :tvos => '13.0' }
  s.swift_version  = '5.4'
  s.source         = { git: 'https://github.com/polarofficial/polar-ble-sdk.git', tag: '5.5.0' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'PolarBleSdk', '~> 5.5'
  s.dependency 'RxSwift', '~> 6.5'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
