// js/map.js
// Handles D3.js rendering of the world map

const MapRenderer = {
    svg: null,
    g: null,
    path: null,
    projection: null,
    width: window.innerWidth,
    height: window.innerHeight,
    isGlobeMode: false,
    zoomBehavior: null,
    dragBehavior: null,
    geoData: null,
    features: null,
    rotation: [0, 0, 0],
    currentTheme: localStorage.getItem("selected-theme") || "dark",
    palettes: {
        dark: ["#3C7A89", "#2E4756", "#16262E", "#F4A261", "#E76F51", "#2A9D8F", "#E9C46A", "#264653", "#8AB17D", "#E07A5F", "#3D5A80", "#98C1D9"],
        light: ["#94a3b8", "#cbd5e1", "#e2e8f0", "#e11d48", "#ea580c", "#d97706", "#2563eb", "#4f46e5", "#7c3aed", "#059669", "#0891b2", "#2563eb"],
        earth: ["#15803d", "#166534", "#14532d", "#854d0e", "#a16207", "#713f12", "#451a03", "#047857", "#064e3b", "#3f6212", "#1e3a5f", "#1e293b"]
    },
    rotationTimer: null,
    isDragging: false,

    getCountryColor(id) {
        const colors = this.palettes[this.currentTheme] || this.palettes.dark;
        const strId = id ? id.toString() : "0";
        let hash = 0;
        for (let i = 0; i < strId.length; i++) {
            hash = strId.charCodeAt(i) + ((hash << 5) - hash);
        }
        return colors[Math.abs(hash) % colors.length];
    },

    updateTheme(theme) {
        this.currentTheme = theme;
        if (this.g) {
            this.g.selectAll(".country")
                .transition().duration(500)
                .attr("fill", d => this.getCountryColor(d.id));
        }
    },

    init(geoData) {
        this.geoData = geoData;
        this.features = geoData.features;
        this.svg = d3.select("#map-container").append("svg")
            .attr("width", this.width)
            .attr("height", this.height);

        // A group for all map elements (for zooming/panning in 2D mode)
        this.g = this.svg.append("g");

        // Initial Projection (2D Natural Earth) perfectly centered!
        this.projection = d3.geoNaturalEarth1();
        // Fit Map exactly to viewport with 30px padding
        this.projection.fitExtent([[30, 30], [this.width - 30, this.height - 30]], this.geoData);

        this.path = d3.geoPath().projection(this.projection);

        // Add sphere (water) - for globe mode
        this.g.append("path")
            .datum({type: "Sphere"})
            .attr("class", "sphere")
            .attr("d", this.path)
            .attr("opacity", 0);

        // Draw Countries
        this.g.selectAll(".country")
            .data(this.features)
            .enter().append("path")
            .attr("class", "country default-transition")
            .attr("d", this.path)
            .attr("fill", d => this.getCountryColor(d.id))
            // The id uses the 3-digit numeric code
            .attr("id", d => `country-${d.id}`)
            .on("mouseenter", (event, d) => typeof UI !== 'undefined' && UI.handleMouseEnter(event, d))
            .on("mousemove", (event) => typeof UI !== 'undefined' && UI.handleMouseMove(event))
            .on("mouseleave", (event, d) => typeof UI !== 'undefined' && UI.handleMouseLeave(event, d))
            .on("click", (event, d) => typeof UI !== 'undefined' && UI.handleCountryClick(event, d));

        // Setup Zoom/Pan for Flat Map
        this.zoomBehavior = d3.zoom()
            .scaleExtent([1, 4])
            // Lock map corners to stay inside a padded screen perimeter so it cannot be lost
            .translateExtent([[-this.width / 4, -this.height / 4], [this.width * 1.25, this.height * 1.25]])
            .filter((event) => {
                if (this.isGlobeMode) return false; // Disable overall zoombehavior on Globe, handled natively
                // Default d3 filter + trackpad pinch support
                return (!event.ctrlKey || event.type === "wheel") && !event.button; 
            })
            .on("zoom", (event) => {
                if (!this.isGlobeMode) {
                    this.g.attr("transform", event.transform);
                }
            });

        // Setup Drag for Globe rotation
        this.dragBehavior = d3.drag()
            .on("start", () => {
                this.isDragging = true;
                if (this.rotationTimer) this.rotationTimer.stop();
            })
            .on("drag", (event) => {
                if (this.isGlobeMode) {
                    const rotate = this.projection.rotate();
                    const k = 90 / this.projection.scale();
                    this.rotation = [
                        rotate[0] + event.dx * k,
                        rotate[1] - event.dy * k
                    ];
                    this.projection.rotate(this.rotation);
                    this.updatePaths();
                }
            })
            .on("end", () => {
                this.isDragging = false;
                if (this.isGlobeMode) this.startAutoRotation();
            });

        // Apply behaviors
        this.svg.call(this.zoomBehavior);
        
        // Listen to window resize
        window.addEventListener('resize', () => this.resize());
        
        // Setup Day/Night Visualization
        this.drawNightTerminator();
        // Update night every minute
        setInterval(() => this.drawNightTerminator(), 60000);

        // Init Stars
        this.initStars();
    },

    initStars() {
        const canvas = document.getElementById("stars-canvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        
        let stars = [];
        const resize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            stars = [];
            for (let i = 0; i < 200; i++) {
                stars.push({
                    x: Math.random() * canvas.width,
                    y: Math.random() * canvas.height,
                    radius: Math.random() * 1.5,
                    opacity: Math.random(),
                    speed: Math.random() * 0.05
                });
            }
        };
        resize();
        window.addEventListener("resize", resize);
        
        const animate = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "#fff";
            stars.forEach(star => {
                ctx.beginPath();
                ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
                ctx.globalAlpha = star.opacity;
                ctx.fill();
                
                star.opacity += (Math.random() - 0.5) * 0.03;
                if (star.opacity < 0.1) star.opacity = 0.1;
                if (star.opacity > 0.8) star.opacity = 0.8;
            });
            requestAnimationFrame(animate);
        };
        animate();
    },

    startAutoRotation() {
        if (this.rotationTimer) this.rotationTimer.stop();
        this.rotationTimer = d3.timer(() => {
            if (this.isGlobeMode && !this.isDragging) {
                const rotate = this.projection.rotate();
                // Slow continuous spin
                this.projection.rotate([rotate[0] + 0.02, rotate[1]]);
                this.updatePaths();
            } else {
                if (this.rotationTimer) this.rotationTimer.stop();
            }
        });
    },

    updatePaths() {
        this.g.selectAll(".country").attr("d", this.path);
        this.g.selectAll(".sphere").attr("d", this.path);
        this.g.selectAll(".night-overlay").attr("d", this.path);
    },

    drawNightTerminator() {
        if (!this.isGlobeMode) {
            const nightPath = this.g.select(".night-overlay");
            if (!nightPath.empty()) nightPath.style("display", "none");
            return;
        } else {
            const nightPath = this.g.select(".night-overlay");
            if (!nightPath.empty()) nightPath.style("display", null);
        }

        // Calculate rough solar terminator based on real-time UTC
        const now = new Date();
        const start = new Date(now.getFullYear(), 0, 0);
        const diff = now - start;
        const dayOfYear = Math.floor(diff / 86400000);
        
        // Sun latitude changes from -23.5 to 23.5 during the year. Approximation:
        const sunLat = 23.5 * Math.sin(2 * Math.PI * (dayOfYear - 80) / 365.25);
        // Sun longitude based on time of day (15 degrees per hour)
        const utcHour = now.getUTCHours() + now.getUTCMinutes() / 60;
        const sunLon = (12 - utcHour) * 15;
        
        // Anti-solar point (center of the night side)
        let nightLon = sunLon > 0 ? sunLon - 180 : sunLon + 180;
        let nightLat = -sunLat;

        const nightCircle = d3.geoCircle()
            .radius(90) // Covers 90 degrees around the anti-solar point (exactly half the Earth)
            .center([nightLon, nightLat])();

        let nightPath = this.g.select(".night-overlay");
        if (nightPath.empty()) {
            nightPath = this.g.append("path")
                .attr("class", "night-overlay")
                .attr("fill", "rgba(0,0,0,0.4)")
                .attr("pointer-events", "none") // explicitly set via script so it never blocks
                // raise above countries
                .raise();
        }
        nightPath.datum(nightCircle).attr("d", this.path);
        // ensure it stays below tooltip but above countries
        nightPath.raise();
    },

    toggleGlobeMode() {
        this.isGlobeMode = !this.isGlobeMode;
        
        // Remove behaviors
        this.svg.on(".zoom", null);
        this.svg.on(".drag", null);
        
        if (this.isGlobeMode) {
            // Switch to Globe
            this.g.transition().duration(750)
                .attr("transform", ""); // Reset zoom 

            const globeScale = Math.min(this.width, this.height) / 2.2;
            this.projection = d3.geoOrthographic()
                .scale(globeScale)
                .translate([this.width / 2, this.height / 2])
                .clipAngle(90)
                .rotate(this.rotation); // keep last globe rotation
                
            this.path = d3.geoPath().projection(this.projection);
            
            // Fade in sphere
            this.g.selectAll(".sphere")
                .attr("display", null)
                .style("pointer-events", "auto")
                .transition().duration(1000).attr("opacity", 1).attr("d", this.path);
            this.g.selectAll(".country").transition().duration(1000).attr("d", this.path);
            
            // Reveal night overlay
            const nightPath = this.g.select(".night-overlay");
            if (!nightPath.empty()) {
                nightPath.style("display", null);
                this.drawNightTerminator();
            }

            this.svg.call(this.dragBehavior);
            
            // Native wheel zoom for Globe to avoid conflicting with Drag behavior
            this.svg.on("wheel.globe", (event) => {
                event.preventDefault();
                const currentScale = this.projection.scale();
                const step = event.deltaY > 0 ? 0.9 : 1.1;
                this.projection.scale(Math.min(2000, Math.max(100, currentScale * step)));
                this.updatePaths();
            });

            this.startAutoRotation();
            
        } else {
            // Switch to 2D Natural Earth
            this.rotation = this.projection.rotate(); // save current globe rotation
            if (this.rotationTimer) this.rotationTimer.stop(); // stop auto-rotation
            
            this.projection = d3.geoNaturalEarth1();
            this.projection.fitExtent([[30, 30], [this.width - 30, this.height - 30]], this.geoData);
            this.projection.rotate([0, 0, 0]); // Reset rotation for flat map
                
            this.path = d3.geoPath().projection(this.projection);
            
            // HIDE Sphere and Night fully to restore full country clicks
            this.g.selectAll(".sphere")
                .style("pointer-events", "none")
                .transition().duration(500)
                .attr("opacity", 0)
                .attr("display", "none");
                
            const nightPath = this.g.select(".night-overlay");
            if (!nightPath.empty()) nightPath.style("display", "none");

            this.g.selectAll(".country").transition().duration(1000).attr("d", this.path);
            
            // Remove globe listeners
            this.svg.on("wheel.globe", null);
            
            // Reapply zoom
            this.svg.call(this.zoomBehavior);
            this.svg.transition().duration(1000).call(this.zoomBehavior.transform, d3.zoomIdentity);
        }
    },
    
    highlightCountry(countryId) {
        d3.selectAll(".country").classed("hovered", false);
        if(countryId) {
            const el = d3.select(`#country-${countryId}`);
            if (!el.empty()) {
                el.classed("hovered", true).raise(); // raise brings it forward
                // re-append sphere so it stays below countries
                // actually raise() moves it to the end of <g> which is correct, 
                // but sphere is also in <g>. Let's keep sphere at index 0.
                this.g.select(".sphere").lower();
            }
        }
    },
    
    zoomToCountry(feature) {
        if(this.isGlobeMode) {
            // Rotate globe to center country smoothly
            const center = d3.geoCentroid(feature);
            d3.transition()
              .duration(1200)
              .tween("rotate", () => {
                const r = d3.interpolate(this.projection.rotate(), [-center[0], -center[1]]);
                return (t) => {
                  this.projection.rotate(r(t));
                  this.rotation = r(t);
                  this.updatePaths();
                };
              });
        } else {
            // 2D box zoom
            const bounds = this.path.bounds(feature);
            const dx = bounds[1][0] - bounds[0][0];
            const dy = bounds[1][1] - bounds[0][1];
            const x = (bounds[0][0] + bounds[1][0]) / 2;
            const y = (bounds[0][1] + bounds[1][1]) / 2;
            
            const scale = Math.max(1, Math.min(4, 0.9 / Math.max(dx / this.width, dy / this.height)));
            const translate = [this.width / 2 - scale * x, this.height / 2 - scale * y];

            this.svg.transition().duration(1200).call(
                this.zoomBehavior.transform,
                d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale)
            );
        }
    },

    resize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.svg.attr("width", this.width).attr("height", this.height);
        
        if (this.isGlobeMode) {
            this.projection.scale(Math.min(this.width, this.height) / 2.2)
                           .translate([this.width / 2, this.height / 2]);
        } else {
            this.projection.fitExtent([[30, 30], [this.width - 30, this.height - 30]], this.geoData);
            if(this.zoomBehavior) {
                this.zoomBehavior.translateExtent([[-this.width / 4, -this.height / 4], [this.width * 1.25, this.height * 1.25]]);
            }
        }
        this.updatePaths();
    }
};
