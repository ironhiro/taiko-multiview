import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchLive, fetchVenues, requestRefresh, type LoadedVenues } from './lib/api';
import type { LiveResponse, Venue, VenueLive } from './lib/types';
import { isCompactViewport, useCompactDevice } from './lib/useCompactDevice';
import { setDiagnosticsContext, report } from './lib/diagnostics';
import { retryUntilDone, type RetryHandle } from './lib/retry';
import { onVenuesSaved } from './lib/settingsChannel';
import { accentStyle, idleMessageFor, LOADING_MESSAGE, venueSummary } from './lib/venue';
import { defaultViewFor, isValidView, viewOptionsFor, type ViewMode } from './lib/views';
import { liveCountOf } from './lib/venueRow';
import { wallTilesFor } from './lib/wallTiles';
import {
  mergedOrder,
  moveInOrder,
  NO_ARRANGEMENT,
  readArrangements,
  tilesOnWall,
  withHidden,
  withVenueArrangement,
  writeArrangements,
  type VenueArrangement,
  type WallArrangements,
} from './lib/wallArrangement';
import {
  chatAfterSignIn,
  chatPlacement,
  chatTileOf,
  forgetChatAfterSignIn,
  sessionNotes,
  signInFailedIn,
  useWideEnoughForChatSidebar,
  withoutSignInFailed,
  type OpenChat,
} from './lib/chatSidebar';
import { isDesktopShell } from './lib/shell';
import { isKakaoPayAddress } from './lib/supportLink';
import { primeAuthStatus } from './lib/googleSignIn';
import { ChatSidebar } from './components/ChatSidebar';
import { GridView, type WallEditing } from './components/GridView';
import { WallEditBar, WallEditToggle } from './components/WallEdit';
import { VenueTabs } from './components/VenueTabs';
import { VenueMark } from './components/VenueMark';
import { ViewPicker } from './components/ViewPicker';
import {
  GRID_DEFAULT,
  GRID_SIZES,
  LayoutPicker,
  readStoredGridSize,
  SpotlightToggle,
  storeGridSize,
  type GridSize,
} from './components/LayoutPicker';
import { readStoredSpotlight, storeSpotlight } from './lib/spotlight';
import { ModeSwitch } from './components/ModeSwitch';
import { SupportLink } from './components/SupportLink';
import { ReplayView } from './components/ReplayView';
import { parseRoute, routeHref, type AppMode, type AppRoute, type ReplayRoute } from './lib/replayRoute';

export default function App() {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [live, setLive] = useState<LiveResponse | null>(null);
  const [activeVenueId, setActiveVenueId] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode | null>(null);
  const [gridSize, setGridSize] = useState<GridSize>(() => readStoredGridSize(storageOrNull()));
  // 크게 보기 in place of the N×N grid, which is kept for when the viewer goes back to it.
  const [spotlight, setSpotlight] = useState(() => readStoredSpotlight(storageOrNull()));
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Only one tile may hold the audio at a time.
  const [audioTileId, setAudioTileId] = useState<string | null>(null);

  // The viewer's order and hidden cabinets, per venue, in this browser alone
  // (lib/wallArrangement.ts); and whether the wall is being arranged right now.
  const [arrangements, setArrangements] = useState<WallArrangements>(() => readArrangements(storageOrNull()));
  const [isEditing, setIsEditing] = useState(false);

  const isCompactDevice = useCompactDevice();
  const isWideEnoughForChat = useWideEnoughForChatSidebar();
  const chatGoesInSidebar =
    chatPlacement({ compact: isCompactDevice, desktopShell: isDesktopShell, wide: isWideEnoughForChat }) === 'sidebar';

  // Whether the server offers Google sign-in decides what the sidebar holds - our own chat or
  // YouTube's in a frame - so the page asks as it loads, wherever there can be a sidebar: by
  // the time a chat is opened the answer is in, and nothing is framed only to be taken away.
  useEffect(() => {
    if (chatGoesInSidebar) {
      void primeAuthStatus();
    }
  }, [chatGoesInSidebar]);

  // The chat open in the sidebar beside the wall, if any.
  const [openChat, setOpenChat] = useState<OpenChat | null>(null);
  // Back from Google's sign-in, the chat the sign-in started from, to open again once its
  // tile is on the wall; and whether the sign-in came back failed. Read once as the page
  // loads, and taken off the session and the address right after, so a reload is a page
  // load like any other.
  const [chatToReopen, setChatToReopen] = useState<OpenChat | null>(() => chatAfterSignIn(sessionNotes(), Date.now()));
  const [signInFailed, setSignInFailed] = useState(() => signInFailedIn(window.location.search));
  useEffect(() => {
    forgetChatAfterSignIn(sessionNotes());
    if (signInFailedIn(window.location.search)) {
      window.history.replaceState(window.history.state, '', withoutSignInFailed(window.location.href));
    }
  }, []);

  // 라이브 or 다시보기, and where in 다시보기 - read from the address and written back to it,
  // never stored: without mode=replay the page is always the wall (lib/replayRoute.ts).
  const [route, setRoute] = useState<AppRoute>(() => parseRoute(window.location.search));
  const isReplay = route.mode === 'replay';

  const abortRef = useRef<AbortController | null>(null);
  const hasChosenView = useRef(false);

  // --- venue configuration ----------------------------------------------------

  // Fetched at start and again whenever the API reports a new settings version - the
  // venue editor saved - so a renamed cabinet or a new venue shows up without a reload.
  // A failed fetch is tried again with growing waits until it succeeds: without the
  // venues there is nothing to put on the wall.
  const [venuesVersion, setVenuesVersion] = useState<number | null>(null);
  // Where 후원하기 goes, when the server has an address for it; it comes with the venues.
  const [supportUrl, setSupportUrl] = useState<string | null>(null);
  // The last failure while the venues are being asked for again; null once they arrive.
  const [venuesRetryError, setVenuesRetryError] = useState<string | null>(null);
  const venuesRetry = useRef<RetryHandle | null>(null);
  const loadRef = useRef<() => Promise<void>>(async () => {});
  const hadVenuesFailure = useRef(false);

  const applyVenues = useCallback((loaded: LoadedVenues) => {
    setVenues(loaded.venues);
    setVenuesVersion(loaded.version);
    setSupportUrl(loaded.supportUrl);

    // Keep the venue on screen if it is still there; otherwise fall back as at start.
    setActiveVenueId((current) => {
      if (current && loaded.venues.some((venue) => venue.id === current)) {
        return current;
      }
      const requested = new URLSearchParams(window.location.search).get('venue');
      return (loaded.venues.find((venue) => venue.id === requested) ?? loaded.venues[0])?.id ?? null;
    });
  }, []);

  // Replaces any fetch still going or waiting, so only the newest answer lands.
  const loadVenues = useCallback(() => {
    venuesRetry.current?.stop();
    venuesRetry.current = retryUntilDone(
      async (signal) => {
        const loaded = await fetchVenues(signal);
        if (signal.aborted) {
          return;
        }
        applyVenues(loaded);
        setVenuesRetryError(null);
        if (hadVenuesFailure.current) {
          hadVenuesFailure.current = false;
          // Whatever the live data said while the venues were missing is stale now.
          void loadRef.current();
        }
      },
      {
        visibility: document,
        onFailure: (cause, failures, delayMs) => {
          const message = cause instanceof Error ? cause.message : '매장 정보를 불러오지 못했습니다';
          hadVenuesFailure.current = true;
          setVenuesRetryError(message);
          report('venues-fetch-failed', { message, failures, retryInMs: delayMs });
        },
      },
    );
  }, [applyVenues]);

  useEffect(() => {
    loadVenues();
    return () => venuesRetry.current?.stop();
  }, [loadVenues]);

  const activeVenue = useMemo(
    () => venues.find((venue) => venue.id === activeVenueId),
    [venues, activeVenueId],
  );

  // --- 라이브 / 다시보기 ----------------------------------------------------------

  const activeVenueIdRef = useRef(activeVenueId);
  activeVenueIdRef.current = activeVenueId;
  const venuesRef = useRef(venues);
  venuesRef.current = venues;

  // Pushed for what Back should undo - switching mode, opening a broadcast - and replaced for
  // the rest (another day, another 회차), so Back does not step through every chip pressed.
  const navigate = useCallback(
    (next: AppRoute, how: 'push' | 'replace', venueId?: string, state: unknown = null) => {
      const href = routeHref(window.location.href, next, venueId ?? activeVenueIdRef.current ?? undefined);
      if (how === 'push') {
        window.history.pushState(state, '', href);
      } else {
        window.history.replaceState(window.history.state, '', href);
      }
      setRoute(next);
    },
    [],
  );

  // Back and Forward move between the wall, a 다시보기 list and a broadcast playing.
  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.search));
      const requested = new URLSearchParams(window.location.search).get('venue');
      if (requested && venuesRef.current.some((venue) => venue.id === requested)) {
        setActiveVenueId(requested);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const changeMode = useCallback(
    (mode: AppMode) => {
      hasChosenView.current = true;
      navigate({ mode, replay: {} }, 'push');
    },
    [navigate],
  );

  // A 방송 없음 chip: that cabinet's newest finished broadcast.
  const openCabinetReplay = useCallback(
    (cabinetId: string) => {
      hasChosenView.current = true;
      navigate({ mode: 'replay', replay: { cabinet: cabinetId } }, 'push');
    },
    [navigate],
  );

  // A broadcast opened from the list is marked, so 목록 can go Back to that list rather than
  // add a step of its own.
  const navigateReplay = useCallback(
    (replay: ReplayRoute, how: 'push' | 'replace') =>
      navigate({ mode: 'replay', replay }, how, undefined, how === 'push' && replay.cabinet ? { replayFromList: true } : null),
    [navigate],
  );

  const closeReplayPlayer = useCallback(() => {
    if ((window.history.state as { replayFromList?: boolean } | null)?.replayFromList) {
      window.history.back();
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const session = Number(params.get('session'));
    navigate(
      { mode: 'replay', replay: { date: params.get('date') ?? undefined, session: session > 0 ? session : undefined } },
      'replace',
    );
  }, [navigate]);

  // The view picker is venue-specific, so a remembered choice may not exist here.
  useEffect(() => {
    if (!activeVenue) {
      return;
    }

    const requested = new URLSearchParams(window.location.search).get('view');
    const canUseUrl = !hasChosenView.current && isValidView(activeVenue, requested);

    setView((current) =>
      canUseUrl
        ? (requested as ViewMode)
        : isValidView(activeVenue, current)
          ? current
          : defaultViewFor(activeVenue, isCompactViewport()),
    );
  }, [activeVenue]);

  // --- live data ------------------------------------------------------------

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const next = await fetchLive(controller.signal);
      setLive(next);
      // The API answers, so the venue list may too: try it now rather than after the wait.
      venuesRetry.current?.now();
      setError(next.venues.find((venue) => venue.error)?.error ?? null);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : '알 수 없는 오류');
        report('live-fetch-failed', { message: cause instanceof Error ? cause.message : String(cause) });
      }
    }
  }, []);

  useEffect(() => {
    loadRef.current = load;
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  // The API rebuilt its venue list: fetch it again.
  const liveVenuesVersion = live?.venuesVersion;
  useEffect(() => {
    if (liveVenuesVersion !== undefined && venuesVersion !== null && liveVenuesVersion !== venuesVersion) {
      loadVenues();
    }
  }, [liveVenuesVersion, venuesVersion, loadVenues]);

  // The editor in the other window just saved. The API notices the file a moment later,
  // so the live data - which carries the new version - is asked for after a short wait.
  useEffect(
    () =>
      onVenuesSaved(() => {
        window.setTimeout(() => void load(), 1500);
      }),
    [load],
  );

  // Follow the backend's own cadence, and skip polling while the tab is hidden.
  useEffect(() => {
    const intervalMs = Math.max(15, live?.pollIntervalSeconds ?? 60) * 1000;

    const tick = () => {
      if (document.visibilityState === 'visible') {
        void load();
      }
    };

    const timer = window.setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', tick);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [load, live?.pollIntervalSeconds]);

  useEffect(() => {
    storeGridSize(storageOrNull(), gridSize);
  }, [gridSize]);

  useEffect(() => {
    storeSpotlight(storageOrNull(), spotlight);
  }, [spotlight]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }

      // "+" makes tiles bigger, which means fewer to a row.
      if (event.key === '+' || event.key === '=') {
        setGridSize((current) => stepGridSize(current, -1));
      } else if (event.key === '-') {
        setGridSize((current) => stepGridSize(current, 1));
      } else if (event.key === '0') {
        setGridSize(GRID_DEFAULT);
      } else {
        return;
      }

      // The shortcuts choose an N×N layout, as the picker's N×N buttons do.
      setSpotlight(false);
      event.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Keep the address bar in step so a venue and view stay linkable. Only after the
  // user picks something, so a first visit keeps a clean URL and its defaults.
  useEffect(() => {
    if (!hasChosenView.current || !activeVenueId || !view) {
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set('venue', activeVenueId);
    url.searchParams.set('view', view);
    window.history.replaceState(null, '', url);
  }, [activeVenueId, view]);

  // The window title names the venue on screen - it is also what the desktop shell's
  // title bar and the taskbar show.
  useEffect(() => {
    const name = activeVenue ? (isReplay ? `${activeVenue.name} 다시보기` : activeVenue.name) : null;
    document.title = name ? `${name} · 태고 멀티뷰` : '태고 멀티뷰';
  }, [activeVenue, isReplay]);

  useEffect(() => {
    setDiagnosticsContext({ venueId: activeVenueId ?? undefined, view: view ?? undefined });
  }, [activeVenueId, view]);

  // --- derived --------------------------------------------------------------

  const liveByVenue = useMemo(() => {
    const map = new Map<string, VenueLive>();
    for (const entry of live?.venues ?? []) {
      map.set(entry.venueId, entry);
    }
    return map;
  }, [live]);

  const activeLive = activeVenueId ? liveByVenue.get(activeVenueId) : undefined;

  const viewOptions = useMemo(() => viewOptionsFor(activeVenue), [activeVenue]);
  // Every cabinet of the view in the venue's own order, hidden ones too: the wall places and
  // leaves them out itself (GridView), so arranging it never rebuilds a player.
  const allTiles = useMemo(
    () => wallTilesFor(activeVenue, view ?? 'all-grid', activeLive),
    [activeVenue, view, activeLive],
  );
  const arrangement = (activeVenueId ? arrangements[activeVenueId] : undefined) ?? NO_ARRANGEMENT;
  const hiddenIds = useMemo(() => new Set(arrangement.hidden), [arrangement]);
  // What is on the wall for everything else - the chat beside it, the chat to open again after
  // a sign-in: a hidden cabinet has no tile to hang either on.
  const tiles = useMemo(() => tilesOnWall(allTiles, hiddenIds, false).shown, [allTiles, hiddenIds]);
  // The sidebar's tile. Gone once its broadcast has ended, the wall has moved to a venue or
  // view without it, or the window has become too narrow for the sidebar: the sidebar then
  // closes for good, rather than keep a chat for a tile no longer there or come back later.
  // Not in 다시보기, which has no wall beside it; the chat stays chosen for the way back.
  const chatTile = chatGoesInSidebar && !isReplay ? chatTileOf(tiles, openChat) : undefined;
  const chatStream = chatTile?.stream;
  useEffect(() => {
    if (openChat && !chatStream && !isReplay) {
      setOpenChat(null);
    }
  }, [openChat, chatStream, isReplay]);

  // The same tile's chat again keeps the state as it is, so nothing renders and the frame
  // is left alone.
  const handleOpenChat = useCallback(
    (tileId: string, videoId: string) =>
      setOpenChat((current) => (current?.tileId === tileId && current.videoId === videoId ? current : { tileId, videoId })),
    [],
  );
  const handleCloseChat = useCallback(() => {
    setOpenChat(null);
    setSignInFailed(false);
  }, []);

  // The chat a sign-in started from, open again as soon as its tile is on the wall - and
  // given up once the wall is up without it, or where there is no sidebar to open.
  useEffect(() => {
    if (!chatToReopen) {
      return;
    }
    if (!chatGoesInSidebar || isReplay) {
      setChatToReopen(null);
    } else if (chatTileOf(tiles, chatToReopen)) {
      setOpenChat(chatToReopen);
      setChatToReopen(null);
    } else if (live && activeVenue && view) {
      setChatToReopen(null);
    }
  }, [chatToReopen, chatGoesInSidebar, isReplay, tiles, live, activeVenue, view]);

  const idle = useMemo(() => (live ? idleMessageFor(activeLive?.venue) : LOADING_MESSAGE), [live, activeLive]);

  const closedSummary = venueSummary(activeLive?.venue);
  const liveCount = liveCountOf(activeVenue, activeLive);

  const selectVenue = useCallback(
    (venueId: string) => {
      hasChosenView.current = true;
      setActiveVenueId(venueId);
      setAudioTileId(null);
      // Another venue's 다시보기 starts at its own newest day.
      if (isReplay) {
        navigate({ mode: 'replay', replay: {} }, 'replace', venueId);
      }
    },
    [isReplay, navigate],
  );

  const selectView = useCallback((next: ViewMode) => {
    hasChosenView.current = true;
    setView(next);
  }, []);

  // --- arranging the wall ----------------------------------------------------

  const updateArrangement = useCallback(
    (change: (current: VenueArrangement) => VenueArrangement) => {
      if (!activeVenueId) {
        return;
      }
      setArrangements((current) => {
        const next = withVenueArrangement(
          current,
          activeVenueId,
          change(current[activeVenueId] ?? NO_ARRANGEMENT),
        );
        writeArrangements(storageOrNull(), next);
        return next;
      });
    },
    [activeVenueId],
  );

  // The whole venue's order, not the view's: a zone view's move is a move in the one order every
  // view of the venue follows.
  const venueTileIds = useMemo(
    () => wallTilesFor(activeVenue, 'all-grid', activeLive).map((tile) => tile.id),
    [activeVenue, activeLive],
  );

  const wallEditing = useMemo<WallEditing>(
    () => ({
      onMove: (tileId, targetId, side) =>
        updateArrangement((current) => ({
          order: moveInOrder(mergedOrder(venueTileIds, current.order), tileId, targetId, side),
          hidden: current.hidden,
        })),
      onSetHidden: (tileId, hidden) => {
        updateArrangement((current) => withHidden(current, tileId, hidden));
        // A hidden tile's sound goes with it, and stays off: it does not move to another tile.
        if (hidden) {
          setAudioTileId((current) => (current === tileId ? null : current));
        }
      },
    }),
    [updateArrangement, venueTileIds],
  );

  const resetArrangement = useCallback(() => updateArrangement(() => NO_ARRANGEMENT), [updateArrangement]);
  const startEditing = useCallback(() => setIsEditing(true), []);
  const stopEditing = useCallback(() => setIsEditing(false), []);

  // 다시보기 has no wall to arrange; the arranging ends there rather than wait for the way back.
  useEffect(() => {
    if (isReplay) {
      setIsEditing(false);
    }
  }, [isReplay]);

  // Escape ends the arranging, as 완료 does.
  useEffect(() => {
    if (!isEditing) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsEditing(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEditing]);

  const editingShown = isEditing && !isReplay;

  const handleRequestAudio = useCallback((tileId: string) => {
    setAudioTileId((current) => (current === tileId ? null : tileId));
  }, []);

  const handleManualRefresh = useCallback(async () => {
    // No venues yet: ask for them again first - refreshing the streams alone would still
    // leave nothing to show them in.
    if (venuesVersion === null) {
      loadVenues();
    }
    setIsRefreshing(true);
    try {
      const next = await requestRefresh();
      setLive(next);
      setError(next.venues.find((venue) => venue.error)?.error ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '새로고침 실패');
    } finally {
      setIsRefreshing(false);
    }
  }, [venuesVersion, loadVenues]);

  // --- render ---------------------------------------------------------------

  const creditClasses = ['credit'];
  if (viewOptions.length <= 1) {
    creditClasses.push('credit--mode-line');
  }
  if (supportUrl && isKakaoPayAddress(supportUrl)) {
    creditClasses.push('credit--kakaopay');
  }

  return (
    <div className={chatStream ? 'app app--chat venue-scope' : 'app venue-scope'} style={accentStyle(activeVenue?.accent)}>
      {/* The marquee: the cabinet's lit sign. Who is on screen, and every control. */}
      <header className="marquee">
        <div className="marquee__brand">
          <p className="wordmark">태고 멀티뷰</p>
          {activeVenue && (
            <h1 className="marquee__venue">
              <VenueMark venue={activeVenue} size="brand" />
              <span className="marquee__venue-name">{activeVenue.name}</span>
            </h1>
          )}
        </div>

        <VenueTabs
          venues={venues}
          liveByVenue={liveByVenue}
          activeVenueId={activeVenueId ?? ''}
          onSelect={selectVenue}
        />

        <div className="marquee__controls">
          {!isReplay && viewOptions.length > 1 && <ViewPicker options={viewOptions} value={view} onChange={selectView} />}
          {!isReplay && (
            <LayoutPicker size={gridSize} onChange={setGridSize} spotlight={spotlight} onSpotlightChange={setSpotlight} />
          )}
          {/* Phones only (the stylesheet hides it elsewhere), and only beside views. */}
          {viewOptions.length > 1 && <ModeSwitch mode={route.mode} onChange={changeMode} placement="marquee" />}
          {/* Phones only too, at the end of the views' row: the sticky bar gains no row. */}
          {!isReplay && viewOptions.length > 1 && (
            <WallEditToggle editing={editingShown} onChange={setIsEditing} placement="marquee" />
          )}
          {/* While 편집 is on, where the credit strip has no room for it: after the layouts on a
              narrow computer, after 편집 in the views' row on a phone held upright (SpotlightToggle). */}
          {editingShown && <SpotlightToggle on={spotlight} onChange={setSpotlight} placement="marquee" />}
        </div>
      </header>

      <div className="stage">
        {venuesRetryError ? (
          <div className="stage__error" role="alert">
            서버에 다시 연결하는 중… ({venuesRetryError})
          </div>
        ) : (
          error && (
            <div className="stage__error" role="alert">
              {error}
            </div>
          )
        )}

        {editingShown && (
          <WallEditBar
            canDrag={!isCompactDevice}
            canReset={arrangement !== NO_ARRANGEMENT}
            onReset={resetArrangement}
            onDone={stopEditing}
            spotlight={spotlight}
          >
            {/* A phone held sideways whose credit strip has no room for it (SpotlightToggle). */}
            <SpotlightToggle on={spotlight} onChange={setSpotlight} placement="editbar" />
          </WallEditBar>
        )}

        <main className="stage__main">
          {/* The wall is taken down in 다시보기, players and all, and built again on the way
              back: the layout and the tile with the sound are App's, so they come back as
              they were. */}
          {isReplay ? (
            activeVenue && (
              <ReplayView
                venue={activeVenue}
                route={route.replay}
                onNavigate={navigateReplay}
                onClosePlayer={closeReplayPlayer}
              />
            )
          ) : (
            <GridView
              tiles={allTiles}
              order={arrangement.order}
              hidden={hiddenIds}
              editing={editingShown ? wallEditing : undefined}
              onEdit={startEditing}
              audioTileId={audioTileId}
              onRequestAudio={handleRequestAudio}
              gridSize={gridSize}
              spotlight={spotlight}
              lazy={isCompactDevice}
              onOpenChat={chatGoesInSidebar ? handleOpenChat : undefined}
              chatTileId={chatTile?.id ?? null}
              idle={idle}
              onOpenReplay={openCabinetReplay}
            />
          )}
        </main>
      </div>

      {chatTile && chatStream && (
        <ChatSidebar
          tileId={chatTile.id}
          label={chatTile.label}
          stream={chatStream}
          signInFailed={signInFailed}
          onClose={handleCloseChat}
        />
      )}

      {/* The credit line: what an arcade screen keeps along its bottom edge. */}
      <footer className={creditClasses.join(' ')}>
        <div className="credit__readout" aria-live="polite">
          {liveCount > 0 ? (
            <p className="tally tally--live">
              <span className="tally__lamp" aria-hidden="true" />
              <span className="tally__count">{liveCount}</span>
              <span className="tally__text">개 송출 중</span>
            </p>
          ) : (
            <p className="tally">
              <span className="tally__lamp" aria-hidden="true" />
              <span className="tally__text">{live ? closedSummary ?? '송출 대기중' : '방송 확인 중'}</span>
            </p>
          )}

          {/* Closed with nothing on air: what there is to watch is what was on before. */}
          {!isReplay && live && liveCount === 0 && closedSummary && activeVenueId && (
            <a
              className="credit__replay"
              href={routeHref(window.location.href, { mode: 'replay', replay: {} }, activeVenueId)}
              onClick={(event) => {
                event.preventDefault();
                changeMode('replay');
              }}
            >
              지난 방송 보기
            </a>
          )}

          {activeLive?.isFallbackSource && (
            <p
              className="credit__note"
              title="API 키가 없어 공개 페이지로 라이브 여부를 확인하고 있습니다. YouTube:ApiKey 를 설정하면 공식 API를 사용합니다."
            >
              {activeLive.source === 'Mock' ? '모의 데이터' : 'API 키 없음 · 공개 페이지로 확인'}
            </p>
          )}

          {/* No time at all means the server has not polled yet, which is not the same as
              "as of now": saying nothing is the honest answer until the first poll lands. */}
          {activeLive?.updatedAt && (
            <p className={supportUrl ? 'credit__updated credit__updated--wide-only' : 'credit__updated'}>
              <time dateTime={activeLive.updatedAt}>
                {new Date(activeLive.updatedAt).toLocaleTimeString('ko-KR')}
              </time>{' '}
              기준
            </p>
          )}

          {supportUrl && <SupportLink address={supportUrl} />}
        </div>

        <ModeSwitch mode={route.mode} onChange={changeMode} placement="credit" onPhone={viewOptions.length <= 1}>
          {!isReplay && <WallEditToggle editing={editingShown} onChange={setIsEditing} placement="credit" />}
          {/* After 편집 where the strip has room for it whatever it says (SpotlightToggle). */}
          {!isReplay && <SpotlightToggle on={spotlight} onChange={setSpotlight} placement="credit" />}
        </ModeSwitch>

        <button
          type="button"
          className="btn credit__refresh"
          onClick={handleManualRefresh}
          disabled={isRefreshing}
          aria-busy={isRefreshing}
        >
          {isRefreshing ? '갱신 중…' : '새로고침'}
        </button>
      </footer>
    </div>
  );
}

/** localStorage, or nothing where the browser will not give it (site data blocked). */
function storageOrNull(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function stepGridSize(current: GridSize, step: number): GridSize {
  const index = GRID_SIZES.indexOf(current) + step;
  return GRID_SIZES[Math.min(GRID_SIZES.length - 1, Math.max(0, index))];
}
