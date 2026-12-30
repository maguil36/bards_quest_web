// mapAudio.js: AudioManager, per-character music and volume settings (classic script).
 // Audio management system for the Switch game
class AudioManager {
    constructor() {
        this.backgroundMusic = document.getElementById('backgroundMusic');
        this.currentTrack = null;
        this.volume = 0.5;      // the music
        this.sfxVolume = 0.5;   // the sound effects: the victory jingle and the time-break static
        this.isMuted = false;
        this.isEnabled = true;
        this.isFading = false; // Track if music is currently fading out

        // Initialize encounter audio with custom loop support
        this.encounterAudio = new Audio();
        this.encounterAudio.preload = 'auto';
        this.isPlayingEncounter = false;
        this.encounterLoopStart = 0;
        this.encounterLoopEnd = 0;
        this.encounterLoopBackTo = 0;

        // Initialize audio settings
        this.backgroundMusic.volume = this.volume;
        this.backgroundMusic.loop = true; // ensure looping
        this.backgroundMusic.preload = 'auto';
        try { this.backgroundMusic.crossOrigin = 'anonymous'; } catch (_) {}

        // Initialize encounter audio volume and custom loop handler
        this.encounterAudio.volume = this.volume;
        this.encounterAudio.addEventListener('timeupdate', () => {
            if (this.isPlayingEncounter && this.encounterAudio.currentTime >= this.encounterLoopEnd) {
                this.encounterAudio.currentTime = this.encounterLoopBackTo > 0 ? this.encounterLoopBackTo : this.encounterLoopStart;
            }
        });

        // Load settings from localStorage
        this.loadSettings();

        // Note: Do not disable audio on play() errors; browsers often block
        // autoplay until user interaction. We'll retry on user input.
        this.backgroundMusic.addEventListener('canplaythrough', () => {
            this.isEnabled = true;
        });
    }

    // Require a file named after the character id only (no legacy fallbacks)
    playCharacterMusic(characterId) {
        if (this.isMuted) return;

        // Allow Victor's music to interrupt any fade-out (for the glitch ending)
        if (characterId === 'victor' && this.isFading) {
            this.isFading = false;
        }

        if (this.isFading) return;

        const audio = this.backgroundMusic;

        // Require a file named after the character id only (no legacy fallbacks)
        const nextTrack = `audio/${characterId}.mp3`;

        if (this.currentTrack !== nextTrack) {
            this.currentTrack = nextTrack;
            audio.src = nextTrack;
            // Restore volume when starting new track (in case it was lowered during fade)
            audio.volume = this.isMuted ? 0 : this.volume;
        }

        // Attempt to play (may be blocked until user interaction)
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
                // Likely autoplay policy; do not disable audio.
                // Music will start on the next user interaction.
            });
        }
    }

    playEncounterMusic(enemyType) {
        if (this.isMuted) return;

        this.backgroundMusic.pause();

        const encounterConfig = this.getEncounterMusicConfig(enemyType);
        if (!encounterConfig) return;

        const { track, loopStart, loopEnd, loopBackTo } = encounterConfig;
        const encounterTrack = `audio/${track}`;

        this.encounterAudio.src = encounterTrack;
        this.encounterLoopStart = loopStart;
        this.encounterLoopEnd = loopEnd;
        this.encounterLoopBackTo = loopBackTo || 0;
        this.isPlayingEncounter = true;

        this.encounterAudio.currentTime = loopStart;
        this.encounterAudio.volume = this.isMuted ? 0 : this.volume;

        const playPromise = this.encounterAudio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
            });
        }
    }

    stopEncounterMusic() {
        this.isPlayingEncounter = false;
        this.encounterAudio.pause();
        this.encounterAudio.currentTime = 0;
    }

    getEncounterMusicConfig(enemyType) {
        const configs = {
            'derseAgent': {
                track: 'vs_derse_encounter.mp3',
                loopStart: 0,
                loopEnd: 41,
                loopBackTo: 2
            },
            'derseGuard': {
                track: 'vs_derse_agent.mp3',
                loopStart: 4,
                loopEnd: 14,
                loopBackTo: 10
            },
            'derseArchagent': {
                track: 'vs_derse_encounter.mp3',
                loopStart: 41,
                loopEnd: 100,
                loopBackTo: 41
            },
            'dd': {
                track: 'vs_derse_midnight_archagents.mp3',
                loopStart: 0,
                loopEnd: 28
            },
            'cd': {
                track: 'vs_derse_midnight_archagents.mp3',
                loopStart: 0,
                loopEnd: 28
            },
            'hb': {
                track: 'vs_derse_midnight_archagents.mp3',
                loopStart: 0,
                loopEnd: 28
            },
            'ss': {
                track: 'vs_derse_midnight_archagents.mp3',
                loopStart: 0,
                loopEnd: 28
            }
        };

        return configs[enemyType] || configs['derseAgent'];
    }

    // Fade out music over specified duration (in milliseconds), then stop
    fadeOutAndStop(duration = 2000) {
        if (this.isFading) return; // Already fading
        if (this.isMuted || this.backgroundMusic.paused) {
            // If already muted or paused, just stop immediately
            this.stopMusic();
            return;
        }

        this.isFading = true;
        const startVolume = this.backgroundMusic.volume;
        const startTime = Date.now();

        const fadeInterval = setInterval(() => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1.0);

            // Calculate new volume (linear fade from startVolume to 0)
            const newVolume = startVolume * (1 - progress);
            this.backgroundMusic.volume = Math.max(0, newVolume);

            // When fade is complete, stop the music
            if (progress >= 1.0) {
                clearInterval(fadeInterval);
                this.stopMusic();
                this.isFading = false;
                // Restore volume for next playback
                this.backgroundMusic.volume = this.isMuted ? 0 : this.volume;
            }
        }, 50); // Update every 50ms for smooth fade
    }

    // Stop background music
    stopMusic() {
        this.backgroundMusic.pause();
        this.backgroundMusic.currentTime = 0;
        this.currentTrack = null;
    }

    // Set volume (0.0 to 1.0)
    setVolume(volume) {
        this.volume = Math.max(0, Math.min(1, volume));
        this.applyVolume();
        this.saveSettings();
    }

    // The sound effects volume (0.0 to 1.0), its own slider in the settings.
    setSfxVolume(volume) {
        this.sfxVolume = Math.max(0, Math.min(1, volume));
        this.applyVolume();
        this.saveSettings();
    }

    getSfxVolume() {
        return this.sfxVolume;
    }

    // Plays a short sound effect so the effects slider can be heard as it moves. It stops 1.2 s after the last move, and
    // restarts at most every 0.4 s; the volume follows the slider while it plays.
    previewSfx() {
        if (!this.previewAudio) this.previewAudio = new Audio('audio/vs_derse_victory.mp3');
        const audio = this.previewAudio;
        const now = Date.now();
        audio.volume = this.isMuted ? 0 : this.sfxVolume;
        clearTimeout(this.previewStop);
        this.previewStop = setTimeout(() => audio.pause(), 1200);
        if (!audio.paused && now - (this.previewAt || 0) < 400) return;
        this.previewAt = now;
        audio.currentTime = 0;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(() => {});
    }

    // Pushes the current volumes (0 while muted) to every music element: the map music, the encounter track and
    // every listener (battle music, victory jingle, time-break static: see onVolumeChange).
    applyVolume() {
        const v = this.isMuted ? 0 : this.volume;
        if (!this.isFading) this.backgroundMusic.volume = v;
        this.encounterAudio.volume = v;
        for (const fn of this.volumeListeners || []) {
            try { fn(this.volume, this.isMuted, this.sfxVolume); } catch (_) {}
        }
    }

    // Registers fn(volume, isMuted, sfxVolume), called on every volume or mute change and once right away.
    onVolumeChange(fn) {
        (this.volumeListeners = this.volumeListeners || []).push(fn);
        fn(this.volume, this.isMuted, this.sfxVolume);
    }

    // Get current volume
    getVolume() {
        return this.volume;
    }

    // Toggle mute
    toggleMute() {
        this.isMuted = !this.isMuted;
        this.applyVolume();
        this.saveSettings();
        return this.isMuted;
    }

    // Check if muted
    isMutedState() {
        return this.isMuted;
    }

    // Enable/disable audio system
    setEnabled(enabled) {
        this.isEnabled = enabled;
        if (!enabled) {
            this.stopMusic();
        }
        this.saveSettings();
    }

    // Check if audio is enabled
    isAudioEnabled() {
        return this.isEnabled;
    }

    // Save audio settings to localStorage
    saveSettings() {
        const settings = {
            volume: this.volume,
            sfxVolume: this.sfxVolume,
            isMuted: this.isMuted,
            isEnabled: this.isEnabled
        };
        localStorage.setItem('switchAudioSettings', JSON.stringify(settings));
    }

    // Load audio settings from localStorage
    loadSettings() {
        const settings = localStorage.getItem('switchAudioSettings');
        if (settings) {
            try {
                const data = JSON.parse(settings);
                this.volume = data.volume !== undefined ? data.volume : 0.5;
                // Saves from before the effects slider had the music volume.
                this.sfxVolume = data.sfxVolume !== undefined ? data.sfxVolume : this.volume;
                this.isMuted = data.isMuted !== undefined ? data.isMuted : false;
                this.isEnabled = data.isEnabled !== undefined ? data.isEnabled : true;

                this.backgroundMusic.volume = this.isMuted ? 0 : this.volume;
            } catch (e) {
                console.warn('Failed to load audio settings:', e);
            }
        }
    }
}

// Keep an exported mapping for documentation or UI, but runtime uses the derived filenames
const MUSIC_THEMES = {
    alexis: { url: 'audio/alexis.mp3'}, // purple bard
    austine: { url: 'audio/austine.mp3'}, // 
    chloe: { url: 'audio/chloe.mp3'}, // pale rapture
    isabela: { url: 'audio/isabela.mp3'}, // 
    nicholas: { url: 'audio/nicholas.mp3'}, // checkmate
    opal: { url: 'audio/opal.mp3'}, // pilot light
    tyson: { url: 'audio/tyson.mp3'}, // indigo archer
    victor: { url: 'audio/victor.mp3'} // a;slidhoerg;oajksd;guei;vrghian;ifuvgh;i
};