// BattleAudio.js: battle music (enemy tracks with loop points), the victory jingle (played while the victory panel is
// open, faded out by stopVictory), and mute and volume handling.
export class BattleAudio {
    constructor() {
        this.audio = new Audio();
        this.currentTrack = null;
        this.volume = 0.5;      // the music
        this.sfxVolume = 0.5;   // the victory jingle
        this.isMuted = false;
        this.isEnabled = true;
        this.loopStart = 0;
        this.loopEnd = 0;
        this.loopBackTo = 0;
        this.isLooping = false;
        this.hasStarted = false;
        this.victoryJingle = null;

        this.audio.volume = this.volume;
        this.audio.preload = 'auto';

        this.audio.addEventListener('timeupdate', () => {
            if (this.isLooping && this.audio.currentTime >= this.loopEnd) {
                const backToTime = this.loopBackTo > 0 ? this.loopBackTo : this.loopStart;
                this.audio.currentTime = backToTime;
                this.hasStarted = true;
            }
        });
    }
    
    playEnemyMusic(enemyId) {
        if (this.isMuted) {
            return;
        }

        const musicConfig = this.getEnemyMusicConfig(enemyId);
        if (!musicConfig) {
            console.warn('[BattleAudio] No music config found for enemy:', enemyId);
            return;
        }

        const { track, loopStart, loopEnd, loopBackTo } = musicConfig;
        const nextTrack = `audio/${track}`;


        if (this.currentTrack !== nextTrack) {
            this.currentTrack = nextTrack;
            this.audio.src = nextTrack;
            this.loopStart = loopStart;
            this.loopEnd = loopEnd;
            this.loopBackTo = loopBackTo || 0;
            this.isLooping = true;
            this.hasStarted = false;

            this.audio.currentTime = loopStart;
            this.audio.volume = this.isMuted ? 0 : this.volume;

            const playPromise = this.audio.play();
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch((err) => {
                    console.error('[BattleAudio] Play failed:', err);
                });
            }
        }
    }
    
    getEnemyMusicConfig(enemyId) {
        const configs = {
            'derseAgent': {
                track: 'vs_derse_agent.mp3',
                loopStart: 67,
                loopEnd: 181,
                loopBackTo: 76
            },
            'derseGuard': {
                track: 'vs_derse_agent.mp3',
                loopStart: 12,
                loopEnd: 68,
                loopBackTo: 0
            },
            'derseArchagent': {
                track: 'vs_derse_archagent.mp3',
                loopStart: 48,
                loopEnd: 176
            },
            'dd': {
                track: 'vs_derse_midnight_archagents.mp3',
                loopStart: 28,
                loopEnd: 119,
                loopBackTo: 35
            },
            'cd': {
                track: 'vs_derse_midnight_archagents.mp3',
                loopStart: 28,
                loopEnd: 119,
                loopBackTo: 35
            },
            'hb': {
                track: 'vs_derse_midnight_archagents.mp3',
                loopStart: 28,
                loopEnd: 119,
                loopBackTo: 35
            },
            'ss': {
                track: 'vs_derse_midnight_archagents.mp3',
                loopStart: 28,
                loopEnd: 119,
                loopBackTo: 35
            }
        };

        return configs[enemyId] || {
            track: 'vs_derse_agent.mp3',
            loopStart: 67,
            loopEnd: 181,
            loopBackTo: 76
        };
    }
    
    // The jingle plays on its own element while the victory panel is open. It is kept in `victoryJingle` so
    // stopVictory() can fade it out when the panel closes. Returns the element, or null when muted or silent.
    playVictory(volume = this.volume) {
        this.stopVictory(0);
        if (this.isMuted || !(volume > 0)) return null;
        const jingle = new Audio('audio/vs_derse_victory.mp3');
        jingle.volume = Math.min(1, volume);
        this.victoryJingle = jingle;
        const playPromise = jingle.play();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch((err) => console.warn('[BattleAudio] Victory play failed:', err));
        }
        return jingle;
    }

    // Fades the victory jingle out over fadeMs (default 250) and pauses it. Safe to call when nothing is playing.
    stopVictory(fadeMs = 250) {
        const jingle = this.victoryJingle;
        if (!jingle) return;
        this.victoryJingle = null;
        const startVolume = jingle.volume;
        if (!(fadeMs > 0) || startVolume <= 0) {
            jingle.pause();
            return;
        }
        const startedAt = Date.now();
        const step = () => {
            const left = 1 - (Date.now() - startedAt) / fadeMs;
            if (left <= 0) {
                jingle.volume = 0;
                jingle.pause();
                return;
            }
            jingle.volume = startVolume * left;
            setTimeout(step, 25);
        };
        step();
    }

    stopMusic() {
        this.audio.pause();
        this.audio.currentTime = 0;
        this.currentTrack = null;
        this.isLooping = false;
    }
    
    setVolume(volume) {
        this.volume = Math.max(0, Math.min(1, volume));
        this.applyVolume();
    }

    // Follows the game's sliders and mute (AudioManager.onVolumeChange, wired in game.js): the battle music follows the
    // music slider, a playing victory jingle the sound effects slider, and both change right away.
    syncVolume(volume, muted, sfxVolume = this.sfxVolume) {
        this.volume = Math.max(0, Math.min(1, volume));
        this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
        this.isMuted = !!muted;
        this.applyVolume();
    }

    applyVolume() {
        const v = this.isMuted ? 0 : this.volume;
        this.audio.volume = v;
        if (this.victoryJingle && !this.victoryJingle.paused) this.victoryJingle.volume = this.isMuted ? 0 : this.sfxVolume;
    }
    
    toggleMute() {
        this.isMuted = !this.isMuted;
        this.audio.volume = this.isMuted ? 0 : this.volume;
    }
}
