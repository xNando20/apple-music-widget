/////////////////
// PARAMS
/////////////////
const queryString = window.location.search;
const urlParams = new URLSearchParams(queryString);
const visibilityDuration = urlParams.get("duration") || 0;
const hideAlbumArt = urlParams.has("hideAlbumArt");

/////////////////
// GLOBAL VARS
/////////////////
let animationSpeed = 0.5;
let widgetVisibility = false;
let albumTween = null;
let currentSongId = null;

////////////////////
// WEBSOCKET SERVER
////////////////////
function connectws() {
	if ("WebSocket" in window) {
		const CiderApp = io("http://localhost:10767/", {
			transports: ["websocket"],
		});

		CiderApp.on("disconnect", () => {
			SetConnectionStatus(false);
			setTimeout(connectws, 5000);
		});

		CiderApp.on("connect", () => SetConnectionStatus(true));

		CiderApp.on("API:Playback", ({ data, type }) => {
			switch (type) {
				case "playbackStatus.nowPlayingItemDidChange":
					UpdateSongInfo(data);
					break;
				case "playbackStatus.playbackTimeDidChange":
					UpdateProgressBar(data);
					break;
				case "playbackStatus.playbackStateDidChange":
					UpdatePlaybackState(data);
					break;
			}
		});
	}
}

////////////////////////
// NOW PLAYING WIDGET
////////////////////////
function UpdateSongInfo(data) {
	let albumArtUrl = data.artwork.url
		.replace("{w}", data.artwork.width)
		.replace("{h}", data.artwork.height);

	const isNewSong = currentSongId !== data.id;
	currentSongId = data.id;

	// Actualizar imágenes
	UpdateAlbumArt(document.getElementById("albumArt"), albumArtUrl);
	UpdateAlbumArt(document.getElementById("backgroundImage"), albumArtUrl);

	// Reiniciar rotación solo si es nueva canción
	if (isNewSong) {
		resetAlbumArtRotation();
		startAlbumArtRotation(true);
	}

	// Actualizar textos
	UpdateTextLabel(document.getElementById("songLabel"), data.name);
	UpdateArtistLabel(document.getElementById("artistLabel"), data.artistName);

	// Fondo atrasado
	setTimeout(() => {
		const backArt = document.getElementById("backgroundImageBack");
		if (backArt) backArt.src = albumArtUrl;
	}, animationSpeed * 1000);

	if (visibilityDuration > 0) {
		setTimeout(() => SetVisibility(false), visibilityDuration * 1000);
	}
}

//////////////////////
// TEXT ANIMATIONS
//////////////////////
function setupMarqueeLoop(span, distance, duration, pause = 5) {
	gsap.to(span, {
		x: -distance,
		duration: duration,
		ease: "power1.inOut",
		repeat: -1,
		yoyo: true,
		repeatDelay: pause,
	});
}

function UpdateTextLabel(div, text) {
	if (div.textContent !== text) {
		div.innerHTML = `<span class="scroll-text">${text}</span>`;
		const span = div.querySelector("span.scroll-text");
		gsap.set(span, { x: 0 });
		gsap.set(div, { opacity: 1 });

		const containerWidth = div.clientWidth;
		const textWidth = span.scrollWidth;
		if (textWidth <= containerWidth) return;

		const distance = textWidth - containerWidth;
		setTimeout(() => setupMarqueeLoop(span, distance, 8, 5), 5000);
	}
}

function UpdateArtistLabel(div, text) {
	if (div.textContent !== text) {
		div.innerHTML = `<span class="scroll-text">${text}</span>`;
		const span = div.querySelector("span.scroll-text");
		gsap.set(span, { x: 0 });
		gsap.set(div, { opacity: 1 });

		const containerWidth = div.clientWidth;
		const textWidth = span.scrollWidth;
		if (textWidth <= containerWidth) return;

		const distance = textWidth - containerWidth;
		setTimeout(() => setupMarqueeLoop(span, distance, 8, 5), 7000);
	}
}

//////////////////////
// ALBUM ART UPDATE
//////////////////////
function UpdateAlbumArt(div, imgsrc) {
	if (div.src !== imgsrc) {
		gsap.to(div, {
			opacity: 0,
			duration: animationSpeed,
			onComplete: () => {
				div.src = imgsrc;
				gsap.to(div, { opacity: 1, duration: animationSpeed });
			},
		});
	}
}

//////////////////////
// ROTATE ALBUM ART
//////////////////////
function resetAlbumArtRotation() {
	const albumArt = document.getElementById("albumArt");
	if (albumTween) albumTween.kill();
	albumTween = null;
	gsap.set(albumArt, { rotation: 0 });
}

function startAlbumArtRotation(reset = false) {
	const albumArt = document.getElementById("albumArt");
	if (albumTween) albumTween.kill();

	albumTween = gsap.fromTo(
		albumArt,
		{ rotation: reset ? 0 : albumArt._gsap?.rotation || 0 },
		{ rotation: "+=360", duration: 10, ease: "linear", repeat: -1 }
	);
}

function pauseAlbumArtRotation() {
	if (albumTween) albumTween.pause();
}

//////////////////////
// PROGRESS BAR
//////////////////////
function UpdateProgressBar(data) {
	const progress =
		(data.currentPlaybackTime / data.currentPlaybackDuration) * 100;
	const progressTime = ConvertSeconds(data.currentPlaybackTime);
	const duration = ConvertSeconds(data.currentPlaybackTimeRemaining);

	document.getElementById("progressBar").style.width = `${progress}%`;
	document.getElementById("progressTime").innerHTML = progressTime;
	document.getElementById("duration").innerHTML = `-${duration}`;
}

function UpdatePlaybackState(data) {
	switch (data.state) {
		case "paused":
		case "stopped":
			pauseAlbumArtRotation();
			break;
		case "playing":
			UpdateSongInfo(data.attributes);
			SetVisibility(true);
			startAlbumArtRotation(false);
			break;
	}
}

//////////////////////
// HELPERS
//////////////////////
function ConvertSeconds(time) {
	const minutes = Math.floor(time / 60);
	const seconds = Math.trunc(time - minutes * 60);
	return `${minutes}:${("0" + seconds).slice(-2)}`;
}

function SetVisibility(isVisible) {
	widgetVisibility = isVisible;
	const mainContainer = document.getElementById("mainContainer");

	gsap.to(mainContainer, {
		bottom: isVisible ? "50%" : "45%",
		opacity: isVisible ? 1 : 0,
		duration: animationSpeed,
		ease: "power1.inOut",
	});
}

function SetConnectionStatus(connected) {
	const statusContainer = document.getElementById("statusContainer");

	if (connected) {
		statusContainer.style.background = "#2FB774";
		statusContainer.innerText = "Connected!";
		gsap.to(statusContainer, { opacity: 0, duration: 2, ease: "linear" });
		console.log("Connected to Cider!");
	} else {
		console.log("Not connected to Cider...");
	}
}

//////////////////////
// RESPONSIVE SCALE
//////////////////////
const outer = document.getElementById("mainContainer");
const maxWidth = outer.clientWidth + 50;

window.addEventListener("resize", () => {
	const scale = window.innerWidth / maxWidth;
	outer.style.transform = `translate(-50%, 50%) scale(${scale})`;
});

outer.style.transform = `translate(-50%, 50%) scale(${
	window.innerWidth / maxWidth
})`;

//////////////////////
// HIDE ALBUM ART
//////////////////////
if (hideAlbumArt) {
	document.getElementById("albumArtBox").style.display = "none";
	document.getElementById("songInfoBox").style.width = "calc(100% - 20px)";
}

// Conectar WebSocket
connectws();

// Inicializar textos existentes
document.addEventListener("DOMContentLoaded", () => {
	const song = document.getElementById("songLabel");
	const art = document.getElementById("artistLabel");

	if (song) UpdateTextLabel(song, song.textContent.trim());
	if (art) UpdateArtistLabel(art, art.textContent.trim());
});
