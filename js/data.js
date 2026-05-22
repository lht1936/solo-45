class DataManager {
    constructor() {
        this.airports = [];
        this.routes = [];
        this.airlines = [];
        this.airportMap = new Map();
        this.airlineMap = new Map();
        this.airportConnections = new Map();
    }

    async loadAllData() {
        try {
            const [airports, routes, airlines] = await Promise.all([
                this.loadJSON('data/airports.json'),
                this.loadJSON('data/routes.json'),
                this.loadJSON('data/airlines.json')
            ]);

            this.airports = airports;
            this.routes = routes;
            this.airlines = airlines;

            this.processData();
            
            return {
                airports: this.airports,
                routes: this.routes,
                airlines: this.airlines
            };
        } catch (error) {
            console.error('Error loading data:', error);
            throw error;
        }
    }

    async loadJSON(path) {
        const response = await fetch(path);
        if (!response.ok) {
            throw new Error(`Failed to load ${path}: ${response.status}`);
        }
        return response.json();
    }

    processData() {
        this.airports.forEach(airport => {
            this.airportMap.set(airport.iata, airport);
            this.airportConnections.set(airport.iata, 0);
        });

        this.airlines.forEach(airline => {
            this.airlineMap.set(airline.iata, airline);
        });

        this.routes.forEach(route => {
            if (this.airportMap.has(route.source)) {
                this.airportConnections.set(
                    route.source, 
                    this.airportConnections.get(route.source) + 1
                );
            }
            if (this.airportMap.has(route.dest)) {
                this.airportConnections.set(
                    route.dest, 
                    this.airportConnections.get(route.dest) + 1
                );
            }
        });

        this.airports.forEach(airport => {
            airport.connections = this.airportConnections.get(airport.iata) || 0;
        });

        this.routes.sort((a, b) => b.frequency - a.frequency);
    }

    getAirportByIata(iata) {
        return this.airportMap.get(iata);
    }

    getAirlineByIata(iata) {
        return this.airlineMap.get(iata);
    }

    getActiveAirlines() {
        const airlineIataSet = new Set();
        this.routes.forEach(route => {
            if (route.airline && route.airline !== '\\N') {
                airlineIataSet.add(route.airline);
            }
        });

        return Array.from(airlineIataSet)
            .map(iata => this.getAirlineByIata(iata))
            .filter(airline => airline && airline.name)
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    getFilteredRoutes(airlineIata = 'all', routeLimit = 'all') {
        let filtered = this.routes;

        if (airlineIata !== 'all') {
            filtered = filtered.filter(route => route.airline === airlineIata);
        }

        if (routeLimit !== 'all') {
            const limit = parseInt(routeLimit);
            filtered = filtered.slice(0, limit);
        }

        return filtered.filter(route => 
            this.airportMap.has(route.source) && 
            this.airportMap.has(route.dest)
        );
    }

    getVisibleAirports(routes) {
        const visibleIataSet = new Set();
        routes.forEach(route => {
            visibleIataSet.add(route.source);
            visibleIataSet.add(route.dest);
        });

        return this.airports.filter(airport => visibleIataSet.has(airport.iata));
    }

    getAirportConnectionsCount(iata) {
        return this.airportConnections.get(iata) || 0;
    }

    getRouteFrequencyScale() {
        if (this.routes.length === 0) return null;

        const frequencies = this.routes.map(r => r.frequency);
        const minFreq = Math.min(...frequencies);
        const maxFreq = Math.max(...frequencies);

        return d3.scaleLinear()
            .domain([minFreq, maxFreq])
            .range([0.5, 3]);
    }
}
