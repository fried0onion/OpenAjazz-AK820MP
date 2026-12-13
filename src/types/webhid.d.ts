// Minimal WebHID typings. TypeScript's DOM lib does not ship WebHID yet.

interface HIDCollectionInfo {
  usagePage: number;
  usage: number;
  type: number;
  children?: HIDCollectionInfo[];
}

interface HIDDevice {
  vendorId: number;
  productId: number;
  productName: string;
  opened: boolean;
  collections: HIDCollectionInfo[];
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport(reportId: number, data: Uint8Array | number[]): Promise<void>;
  addEventListener(
    type: 'inputreport',
    listener: (event: HIDInputReportEvent) => void,
  ): void;
  removeEventListener(
    type: 'inputreport',
    listener: (event: HIDInputReportEvent) => void,
  ): void;
}

interface HIDInputReportEvent extends Event {
  readonly data: DataView;
  readonly device: HIDDevice;
  readonly reportId: number;
}

interface HIDDeviceRequestOptions {
  filters: Array<Record<string, number>>;
  exclusionFilters?: Array<Record<string, number>>;
}

interface HID {
  requestDevice(options: HIDDeviceRequestOptions): Promise<HIDDevice[]>;
  getDevices(): Promise<HIDDevice[]>;
}

interface Navigator {
  readonly hid: HID;
}
