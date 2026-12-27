import { requireOptionalNativeModule, type NativeModule } from 'expo';

declare class CloudCopy extends NativeModule<{ onChange: () => void }> {
  all(): Record<string, string>;
  set(key: string, text: string): void;
  remove(key: string): void;
}
/** Only on the iPhone and iPad. On Android the phone's own backup does this job. */
export default requireOptionalNativeModule<CloudCopy>('CloudCopy');
