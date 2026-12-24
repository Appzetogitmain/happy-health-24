import React from 'react';
import { AccessibilityInfo, TextInput } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ReactTestRenderer, { type ReactTestInstance, type ReactTestRenderer as Tree } from 'react-test-renderer';
import { setLanguage } from '@shared/i18n';
import App from '../App';

const { act } = ReactTestRenderer;
let tree: Tree;
export const root = () => tree.root;

export const textOf = (node: ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
export const screen = () => textOf(tree.root);
export const wait = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

/** Presses the newest button showing this text or label. Only the button of the top screen counts. */
export async function press(label: string, pause = 800, first = false) {
  const hit = (n: ReactTestInstance) =>
    typeof n.props.onPress === 'function' && !n.props.disabled && (textOf(n) === label || n.props.accessibilityLabel === label);
  const buttons = tree.root.findAll(hit);
  if (!buttons.length) {
    throw new Error(`No button "${label}" on: ${screen().slice(-900)}`);
  }
  await act(async () => {
    buttons[first ? 0 : buttons.length - 1]!.props.onPress();
  });
  await wait(pause);
}
/** Presses the newest row or card whose text starts with this. */
export async function pressStart(start: string) {
  const rows = tree.root.findAll(n => typeof n.props.onPress === 'function' && !n.props.disabled && textOf(n).startsWith(start));
  if (!rows.length) {
    throw new Error(`No row "${start}" on: ${screen().slice(-900)}`);
  }
  await act(async () => {
    rows[rows.length - 1]!.props.onPress();
  });
  await wait(800);
}
export async function tick(label: string) {
  const rows = tree.root.findAll(n => n.props.accessibilityRole === 'checkbox' && !!n.props.onPress && textOf(n).startsWith(label));
  await act(async () => {
    rows[rows.length - 1]!.props.onPress();
  });
}
export async function type(label: string, value: string) {
  const inputs = tree.root.findAllByType(TextInput).filter(n => n.props.accessibilityLabel === label);
  await act(async () => {
    inputs[inputs.length - 1]!.props.onChangeText(value);
  });
}
export async function open(saved: string | null) {
  await AsyncStorage.clear();
  if (saved) {
    await AsyncStorage.setItem('session.v1', saved);
  }
  await act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  await wait(7000);
}
export const savedDemo = async () => JSON.parse((await AsyncStorage.getItem('demo.v2'))!);

export function setUpFakeApp() {
  beforeEach(() => {
    // A fixed Friday morning, so days and free times never depend on when tests run.
    jest.useFakeTimers({ now: new Date(2026, 11, 18, 9, 0) });
    setLanguage('en');
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  });
  afterEach(async () => {
    await act(async () => {
      tree?.unmount();
    });
    jest.useRealTimers();
  });
}

export const finished = JSON.stringify({
  language: 'en',
  introSeen: true,
  phone: '9825055512',
  verified: true,
  consent: { terms: true, whatsapp: true, offers: false, agreedAt: '2026-12-18T03:30:00.000Z', version: 1 },
  profile: { name: 'MAHESH PATEL', dob: '1962-08-14', gender: 'male', conditions: [] },
  permissionsSeen: true,
  unlock: { biometric: false, pin: false },
});
