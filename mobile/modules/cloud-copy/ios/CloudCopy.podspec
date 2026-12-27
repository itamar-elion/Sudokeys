Pod::Spec.new do |s|
  s.name           = 'CloudCopy'
  s.version        = '1.0.0'
  s.summary        = 'A small copy of the progress in the player\'s own iCloud'
  s.author         = 'Sudokeys'
  s.homepage       = 'https://sudokeys.pages.dev/'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.swift'
end
