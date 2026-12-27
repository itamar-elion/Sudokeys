import ExpoModulesCore
import Foundation

/// iCloud's key-value store. Without iCloud, or without its entitlement in the build, writes stay on the phone.
public class CloudCopyModule: Module {
  private var observer: NSObjectProtocol?
  private var store: NSUbiquitousKeyValueStore { .default }

  public func definition() -> ModuleDefinition {
    Name("CloudCopy")
    Events("onChange")

    OnCreate {
      self.observer = NotificationCenter.default.addObserver(
        forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: self.store, queue: .main
      ) { [weak self] _ in self?.sendEvent("onChange") }
      self.store.synchronize()
    }
    OnDestroy {
      if let observer = self.observer { NotificationCenter.default.removeObserver(observer) }
    }

    Function("all") { () -> [String: String] in
      self.store.dictionaryRepresentation.compactMapValues { $0 as? String }
    }
    Function("set") { (key: String, text: String) in
      self.store.set(text, forKey: key)
      self.store.synchronize()
    }
    Function("remove") { (key: String) in self.store.removeObject(forKey: key) }
  }
}
