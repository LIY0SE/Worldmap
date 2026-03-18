// js/data.js
// Handles fetching and processing of geographic and country data

const DataService = {
    geoData: null,
    countriesData: new Map(), // Maps country id (iso_n3) to REST info

    async loadGeoData() {
        try {
            // Using 110m resolution for smooth globe rotating
            const response = await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json');
            const topo = await response.json();
            this.geoData = topojson.feature(topo, topo.objects.countries);
            return this.geoData;
        } catch (error) {
            console.error("Error loading GeoData:", error);
            throw error;
        }
    },

    async loadCountriesInfo() {
        try {
            const response = await fetch('https://restcountries.com/v3.1/all?fields=name,capital,population,flags,currencies,timezones,ccn3');
            if (!response.ok) {
                console.warn(`REST Countries API returned ${response.status}`);
            }
            const data = await response.json();
            
            if (Array.isArray(data)) {
                data.forEach(country => {
                    if (country.ccn3) {
                        this.countriesData.set(country.ccn3, country);
                    }
                });
            } else {
                console.warn("Unexpected REST Countries API format:", data);
            }
        } catch (error) {
            console.error("Error loading REST Countries API. Map will render without enhanced country data.", error);
        }
        return this.countriesData;
    },

    async initialize() {
        await Promise.all([this.loadGeoData(), this.loadCountriesInfo()]);
    },

    getCountryInfo(id) {
        return this.countriesData.get(id);
    },

    searchCountries(query) {
        if (!query) return [];
        query = query.toLowerCase();
        const results = [];
        this.countriesData.forEach(country => {
            if (country.name.common.toLowerCase().includes(query)) {
                results.push(country);
            }
        });
        return results;
    },

    getLocalTime(timezones) {
        if (!timezones || timezones.length === 0) return "--:--:--";
        const tz = timezones[0]; // Take main timezone
        if (tz === "UTC") {
            return luxon.DateTime.utc().toFormat('HH:mm:ss');
        }
        
        // Parse UTC+05:30 to an offset
        const match = tz.match(/UTC([+-]\d{2}):(\d{2})/);
        if (match) {
            const sign = match[1][0] === '+' ? 1 : -1;
            const hours = parseInt(match[1].slice(1), 10);
            const minutes = parseInt(match[2] || 0, 10);
            const offsetMinutes = sign * (hours * 60 + minutes);
            const localTime = luxon.DateTime.utc().plus({ minutes: offsetMinutes });
            return localTime.toFormat('HH:mm:ss');
        }
        return "--:--:--";
    },

    async detectHomeCountry() {
        try {
            const res = await fetch('https://ipapi.co/json/');
            const data = await res.json();
            if (data.country_code_iso3) {
                return data.country_code_iso3; // Returns 'IND', 'USA', etc.
            }
        } catch (e) {
            console.warn("Could not auto-detect location", e);
        }
        return null;
    }
};
