jest.mock('react-native-picker-select', () => () => null);
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) },
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
// The stand-in keeps the real order: the first page is back on the screen BEFORE the room says that it ended.
let mockSetIn: (value: boolean) => void;
let mockGiven: any;
let mockRooms = 0;
jest.mock('../src/components_modern/mediasfu_components/ModernMediasfuGeneric', () => ({
  __esModule: true,
  default: (props: any) => {
    const react = jest.requireActual('react');
    const { Text: Words } = jest.requireActual('react-native');
    const [inRoom, setIn] = react.useState(false);
    const was = react.useRef(false);
    mockSetIn = setIn; mockGiven = props;
    react.useEffect(() => { mockRooms += 1; }, []);
    react.useEffect(() => { if (inRoom) was.current = true; else if (was.current) { was.current = false; props.onRoomEnded(); } }, [inRoom]);
    const Page = props.PrejoinPage;
    return inRoom ? <Words>the room</Words> : <Page parameters={{}} credentials={{}} />;
  },
}));
let mockStarts: any[] = [];
jest.mock('../src/components/miscComponents/PreJoinPage', () => ({
  __esModule: true,
  default: (props: any) => {
    jest.requireActual('react').useEffect(() => { mockStarts.push(props.noUIPreJoinOptions?.action ?? 'form'); }, []);
    return null;
  },
}));
import React from 'react';
import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { MediasfuRoom } from '../src/components_modern/mediasfu_components/MediasfuRoom';

jest.setTimeout(30000); // the first room loads every part of it

beforeEach(() => { mockStarts = []; mockRooms = 0; });

let tree: any;
const show = async (room: React.ReactElement) => { await act(async () => { tree = create(room); }); };
const text = () => tree.root.findAllByType(Text).map((node: any) => node.props.children).flat().join(' ');
const press = (label: string) => act(async () => { tree.root.findAll((node: any) => node.props.accessibilityLabel === label && node.props.onPress)[0].props.onPress(); });
afterEach(async () => { await act(async () => tree.unmount()); });

describe.each([['', React.Fragment], [' in StrictMode', React.StrictMode]] as [string, any][])('the end of a room%s', (_n, Around) => {
  const once = Around === React.StrictMode ? 2 : 1; // StrictMode runs every effect of a new part twice, on purpose
  test.each([[undefined, 'create', 'Start a new room'], ['p12345678', 'join', 'Join again']])('room %s: nothing starts by itself, the button starts once in a clean room', async (room, action, button) => {
    const ended = jest.fn();
    await show(<Around><MediasfuRoom server="https://a.test" name="ava" room={room} onEnded={ended} /></Around>);
    expect(mockStarts).toHaveLength(once);
    expect(mockStarts[0]).toBe(action);
    await act(async () => mockSetIn(true));
    expect(text()).toContain('the room');
    await act(async () => mockSetIn(false));
    expect(text()).toContain('You left the room');
    expect(mockStarts).toHaveLength(once);
    expect(ended).toHaveBeenCalledTimes(1);
    const rooms = mockRooms;
    await press(button);
    expect(mockStarts).toHaveLength(2 * once);
    expect(mockRooms).toBe(rooms + once);
    // And a second time.
    await act(async () => mockSetIn(true)); await act(async () => mockSetIn(false));
    expect(mockStarts).toHaveLength(2 * once);
    expect(ended).toHaveBeenCalledTimes(2);
  });

  test('a join that fails after the page went away is told, and does not start again by itself', async () => {
    await show(<Around><MediasfuRoom server="https://a.test" name="ava" room="p12345678" /></Around>);
    await act(async () => mockSetIn(true));
    await act(async () => { mockSetIn(false); mockGiven.onPreJoinError({ action: 'join', message: 'Failed to join the room.' }); });
    expect(mockStarts).toHaveLength(once);
  });
});
