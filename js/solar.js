// js/solar.js
// Handles full solar system simulator rendering overlay

const SolarSystem = {
    svg: null,
    g: null,
    width: window.innerWidth,
    height: window.innerHeight,
    isActive: false,
    timer: null,
    zoomBehavior: null,
    currentScale: 1,

    // Relative mock values for decent layout fit
    planets: [
        { name: "Sun", r: 35, d: 0, speed: 0, speedScale: 0, angle: 0, color: "url(#sun-gradient)", info: { type: "Star", mass: "1.989 × 10^30 kg", temp: "5,778 K", fact: "Center of our solar system." } },
        { name: "Mercury", r: 4, d: 60, speed: 0.002, speedScale: 0.002, angle: Math.random() * 360, color: "#9aa0a6", info: { type: "Terrestrial", moons: "0", day: "58 Earth Days", fact: "Smallest and closest to the Sun." } },
        { name: "Venus", r: 7, d: 90, speed: 0.0015, speedScale: 0.0015, angle: Math.random() * 360, color: "#e3c58d", info: { type: "Terrestrial", moons: "0", day: "243 Earth Days", fact: "Hottest planet due to runaway greenhouse effect." } },
        { name: "Earth", r: 8, d: 130, speed: 0.001, speedScale: 0.001, angle: Math.random() * 360, color: "#4285f4", info: { type: "Terrestrial", moons: "1", day: "24 Hours", fact: "Only known planet keeping life." } },
        { name: "Mars", r: 6, d: 180, speed: 0.0007, speedScale: 0.0007, angle: Math.random() * 360, color: "#d93025", info: { type: "Terrestrial", moons: "2", day: "24.6 Hours", fact: "Known as the Red Planet due to iron oxide." } },
        { name: "Jupiter", r: 18, d: 260, speed: 0.0003, speedScale: 0.0003, angle: Math.random() * 360, color: "#f7b538", info: { type: "Gas Giant", moons: "95", day: "9.9 Hours", fact: "Largest planet with Great Red Spot storm." } },
        { name: "Saturn", r: 14, d: 330, speed: 0.0002, speedScale: 0.0002, angle: Math.random() * 360, color: "#f0dc82", hasRings: true, info: { type: "Gas Giant", moons: "146", day: "10.7 Hours", fact: "Famous for its spectacular ring system." } },
        { name: "Uranus", r: 11, d: 410, speed: 0.00012, speedScale: 0.00012, angle: Math.random() * 360, color: "#46d2d2", info: { type: "Ice Giant", moons: "28", day: "17.2 Hours (retrograde)", fact: "Rotates on its side with extreme tilt." } },
        { name: "Neptune", r: 10, d: 490, speed: 0.00008, speedScale: 0.00008, angle: Math.random() * 360, color: "#2b4acb", info: { type: "Ice Giant", moons: "16", day: "16 Hours", fact: "Windiest planet in the solar system." } }
    ],

    init() {
        const container = d3.select("#solar-container");
        this.svg = container.append("svg")
            .attr("width", this.width)
            .attr("height", this.height);

        // Add Defs for Gradients
        const defs = this.svg.append("defs");
        const sunGrad = defs.append("radialGradient")
            .attr("id", "sun-gradient")
            .attr("cx", "50%").attr("cy", "50%").attr("r", "50%");
        sunGrad.append("stop").attr("offset", "0%").attr("stop-color", "#ffffff");
        sunGrad.append("stop").attr("offset", "15%").attr("stop-color", "#ffeb3b");
        sunGrad.append("stop").attr("offset", "60%").attr("stop-color", "#f44336");
        sunGrad.append("stop").attr("offset", "100%").attr("stop-color", "rgba(244, 67, 54, 0)");

        // Group loaded to center
        this.g = this.svg.append("g")
            .attr("transform", `translate(${this.width/2}, ${this.height/2})`);

        // Setup Zoom
        this.zoomBehavior = d3.zoom()
            .scaleExtent([0.5, 5])
            .on("zoom", (event) => {
                this.currentScale = event.transform.k;
                this.g.attr("transform", `translate(${this.width/2 + event.transform.x}, ${this.height/2 + event.transform.y}) scale(${event.transform.k})`);
            });
        this.svg.call(this.zoomBehavior);

        this.drawOrbits();
        this.drawPlanets();

        window.addEventListener("resize", () => this.resize());
    },

    drawOrbits() {
        this.planets.forEach(p => {
            if (p.d > 0) {
                this.g.append("circle")
                    .attr("cx", 0).attr("cy", 0)
                    .attr("r", p.d)
                    .attr("fill", "none")
                    .attr("stroke", "rgba(255,255,255,0.08)")
                    .attr("stroke-width", 1)
                    .attr("stroke-dasharray", "4,4")
                    .attr("class", "orbit-line");
            }
        });
    },

    drawPlanets() {
        const nodes = this.g.selectAll(".planet-wrap")
            .data(this.planets)
            .enter().append("g")
            .attr("class", "planet-wrap")
            .attr("cursor", "pointer")
            .on("click", (event, d) => this.zoomToPlanet(d))
            .on("mouseenter", (event, d) => this.showTooltip(event, d))
            .on("mouseleave", () => this.hideTooltip());

        // Spheres/Dots
        nodes.append("circle")
            .attr("class", d => d.name === "Sun" ? "sun-orb" : "planet-orb")
            .attr("r", d => d.r)
            .attr("fill", d => d.color)
            .attr("filter", d => d.name == "Sun" ? "drop-shadow(0 0 15px #f44336)" : "none");

        // Saturn Rings
        nodes.filter(d => d.hasRings)
            .append("ellipse")
            .attr("cx", 0).attr("cy", 0)
            .attr("rx", d => d.r * 1.8).attr("ry", d => d.r * 0.6)
            .attr("fill", "none")
            .attr("stroke", "rgba(240, 220, 130, 0.4)")
            .attr("stroke-width", 3)
            .attr("transform", "rotate(20)");

        // Labels
        nodes.append("text")
            .attr("dy", d => d.r + 15)
            .attr("text-anchor", "middle")
            .attr("fill", "#8b949e")
            .attr("font-size", "11px")
            .text(d => d.name);
    },

    animate() {
        this.timer = d3.timer(() => {
            this.planets.forEach(p => {
                p.angle += p.speedScale; // update orbit angle
                const x = p.d * Math.cos(p.angle);
                const y = p.d * Math.sin(p.angle);
                
                this.g.selectAll(".planet-wrap")
                    .filter(d => d.name === p.name)
                    .attr("transform", `translate(${x}, ${y})`);
            });
        });
    },

    toggleView() {
        this.isActive = !this.isActive;
        const container = document.getElementById("solar-container");
        
        if (this.isActive) {
            container.classList.add("active");
            container.style.pointerEvents = "auto";
            if (!this.svg) this.init();
            this.animate();
        } else {
            container.classList.remove("active");
            container.style.pointerEvents = "none";
            if (this.timer) this.timer.stop();
        }
    },

    zoomToPlanet(planet) {
        const x = planet.d * Math.cos(planet.angle);
        const y = planet.d * Math.sin(planet.angle);
        
        // Scale factor proportional to planet size
        const targetScale = Math.min(4, Math.max(1.5, 120 / planet.r));
        
        this.svg.transition().duration(1200).call(
            this.zoomBehavior.transform,
            d3.zoomIdentity.translate(-x * targetScale, -y * targetScale).scale(targetScale)
        );

        // Open custom details panel
        if (typeof UI !== 'undefined') {
            const prepInfo = {
                name: { common: planet.name },
                flags: { svg: "" }, // or empty
                capital: [planet.info.type],
                population: planet.info.moons + " Moons",
                currencies: { text: { name: planet.info.day, symbol: "Day" } },
                timezones: [planet.info.fact]
            };
            setTimeout(() => UI.openModal(prepInfo), 1100);
        }
    },

    showTooltip(event, planet) {
        if (!typeof UI !== 'undefined' || !UI.tooltip) return;
        UI.tooltip.querySelector(".country-name").textContent = planet.name;
        UI.tooltip.querySelector(".local-time").textContent = planet.info.type;
        UI.tooltip.classList.add("visible");
        UI.tooltip.style.left = (event.pageX) + "px";
        UI.tooltip.style.top = (event.pageY) + "px";
    },

    hideTooltip() {
        if (typeof UI !== 'undefined' && UI.tooltip) {
            UI.tooltip.classList.remove("visible");
        }
    },

    resize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        if (this.svg) {
            this.svg.attr("width", this.width).attr("height", this.height);
            this.g.attr("transform", `translate(${this.width/2}, ${this.height/2})`);
        }
    }
};
