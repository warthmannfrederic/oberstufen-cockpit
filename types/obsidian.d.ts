// Minimale Obsidian-API-Typen für das Oberstufen-Cockpit Plugin.
// Vollständige Typen: https://github.com/obsidianmd/obsidianapi

declare module 'obsidian' {
  import { EventRef } from 'obsidian';

  export class App {
    vault: Vault;
    workspace: Workspace;
    commands: Commands;
  }

  export class Vault {
    adapter: Adapter;
    getAbstractFileByPath(path: string): TFile | TFolder | null;
    getFileByPath(path: string): Promise<TFile | null>;
    getFolderByPath(path: string): Promise<TFolder | null>;
    createFolder(path: string): Promise<TFolder>;
    create(path: string, content: string): Promise<TFile>;
    modify(file: TFile, content: string): Promise<void>;
    delete(file: TFile): Promise<void>;
    read(file: TFile): Promise<string>;
    binaryRead(file: TFile): Promise<Uint8Array>;
    on(event: string, callback: (data: any) => any): EventRef;
    off(ref: EventRef): void;
    getAllLoadedFiles(): TFile[];
    getAllLoadedFolders(): TFolder[];
  }

  export class Adapter {
    list(path: string): Promise<string[]>;
    mkdir(path: string): Promise<void>;
    read(path: string): Promise<string>;
    write(path: string, data: string): Promise<void>;
    exists(path: string): Promise<boolean>;
    remove(path: string): Promise<void>;
  }

  export class TFile {
    path: string;
    name: string;
    extension: string;
    parent: TFolder | null;
    stat: { size: number; mtime: number; ctime: number };
  }

  export class TFolder {
    path: string;
    name: string;
    parent: TFolder | null;
    children: (TFile | TFolder)[];
  }

  export class Workspace {
    on(event: string, callback: (data: any) => any): EventRef;
    off(ref: EventRef): void;
    getActiveView(): any;
    getLeavesOfType(type: string): any[];
    getLeaf(id?: string): any;
    splitActiveLeaf(): any;
    revealLeaf(leaf: any): void;
    iterateAllLeaves(callback: (leaf: any) => void): void;
    detachLeavesOfType(type: string): void;
    on(event: string, callback: (data: any) => any): EventRef;
  }

  export class Commands {
    addCommand(command: Command): void;
  }

  export interface Command {
    id: string;
    name: string;
    check?: () => boolean;
    callback: () => void;
    hotkeys?: any[];
    icon?: string;
  }

  export class ItemView {
    containerEl: HTMLElement;
    app: App;
    constructor(leaf: any);
    getViewType(): string;
    getDisplayText(): string;
    getIcon(): string;
    onOpen(): void;
    onClose(): void;
    onResize(): void;
  }

  export class Platform {
    static isDesktop: boolean;
    static isMobile: boolean;
    static isIos: boolean;
    static isAndroid: boolean;
    static isMacOs: boolean;
    static isWindows: boolean;
    static isLinux: boolean;
  }

  export class Notice {
    constructor(message: string, timeout?: number);
  }

  export class SuggestModal extends any {}
  export class Modal {
    containerEl: HTMLElement;
    contentEl: HTMLElement;
    app: App;
    constructor(app: App);
    open(): void;
    close(): void;
    onOpen(): void;
    onClose(): void;
  }

  export class Setting {
    containerEl: HTMLElement;
    nameEl: HTMLElement;
    descEl: HTMLElement;
    controlEl: HTMLElement;
    constructor(containerEl: HTMLElement);
    setName(name: string): Setting;
    setDesc(desc: string): Setting;
    addControl(control: (el: HTMLElement) => void): Setting;
    addButton(ctrl: (btn: ButtonComponent) => void): Setting;
    addDropdown(ctrl: (dd: DropdownComponent) => void): Setting;
    addToggle(ctrl: (t: ToggleComponent) => void): Setting;
    addText(ctrl: (t: TextComponent) => void): Setting;
    addExtraButton(ctrl: (b: ButtonComponent) => void): Setting;
    addExtraToggle(ctrl: (t: ToggleComponent) => void): void;
    addExtraDropdown(ctrl: (d: DropdownComponent) => void): void;
    addSearch(ctrl: (s: TextComponent) => void): Setting;
    addColorPicker(ctrl: (c: ColorPickerComponent) => void): Setting;
    addDatePicker(ctrl: (d: DatePickerComponent) => void): Setting;
    addTimePicker(ctrl: (t: TimePickerComponent) => void): Setting;
  }

  export interface ButtonComponent {
    setButtonText(text: string): ButtonComponent;
    setTooltip(text: string): ButtonComponent;
    setCta(): ButtonComponent;
    onClick(callback: (evt: MouseEvent) => void): ButtonComponent;
    setDisabled(disabled: boolean): ButtonComponent;
  }

  export interface ToggleComponent {
    setValue(value: boolean): ToggleComponent;
    onChange(callback: (value: boolean) => void): ToggleComponent;
  }

  export interface DropdownComponent {
    addOption(value: string, name: string): DropdownComponent;
    setValue(value: string): DropdownComponent;
    onChange(callback: (value: string) => void): DropdownComponent;
  }

  export interface TextComponent {
    setValue(value: string): TextComponent;
    onChange(callback: (value: string) => void): TextComponent;
    setPlaceholder(placeholder: string): TextComponent;
    setInputPlaceholder(placeholder: string): TextComponent;
  }

  export interface ColorPickerComponent {
    setValue(value: string): ColorPickerComponent;
    onChange(callback: (value: string) => void): ColorPickerComponent;
  }

  export interface DatePickerComponent {
    setValue(value: string): DatePickerComponent;
    onChange(callback: (value: string) => void): DatePickerComponent;
  }

  export interface TimePickerComponent {
    setValue(value: string): TimePickerComponent;
    onChange(callback: (value: string) => void): TimePickerComponent;
  }

  export class Plugin {
    app: App;
    manifest: any;
    onload(): void;
    onunload(): void;
    registerView(type: string, view: () => ItemView): void;
    registerEvent(ref: EventRef): void;
    registerInterval(interval: number, callback: () => void): void;
    addCommand(command: Command): void;
    addSettingTab(tab: SettingTab): void;
  }

  export class SettingTab {
    app: App;
    containerEl: HTMLElement;
    plugin: any;
    constructor(app: App, plugin: any);
    display(): void;
    hide(): void;
  }

  export function normalizePath(path: string): string;
  export function moment(date?: any): any;

  export interface Registry {
    views: { [key: string]: any };
  }

  export interface TFileStat {
    size: number;
    mtime: number;
    ctime: number;
  }
}

declare const require: any;
