// js/app.js
// Entry point

document.addEventListener("DOMContentLoaded", async () => {
    try {
        // 1. Initialize UI (binds events, sets up audio)
        UI.init();
        
        // 2. Load all Geographic Data and Country Info
        await DataService.initialize();
        
        // 3. Initialize the Map with GeoData
        MapRenderer.init(DataService.geoData);

        // Hide Loading Screen
        setTimeout(() => {
            const loading = document.getElementById("loading-screen");
            loading.classList.remove("active");
            // Also resume audio context safely if possible
            if(UI.audioCtx && UI.audioCtx.state === 'suspended'){
                document.body.addEventListener('click', () => {
                    UI.audioCtx.resume();
                }, { once: true });
            }
        }, 1200);

    } catch (error) {
        console.error("Initialization Failed:", error);
        const loadingMsg = document.querySelector("#loading-screen h2");
        if(loadingMsg) {
            loadingMsg.textContent = "Error initializing map. Please refresh.";
            loadingMsg.style.color = "#ff4444";
        }
        const spinner = document.querySelector(".spinner");
        if(spinner) spinner.style.display = "none";
    }
});
