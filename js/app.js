class FlightNetworkApp {
    constructor() {
        this.dataManager = new DataManager();
        this.globe = null;
        this.tooltip = null;
        this.currentAirline = 'all';
        this.currentRouteLimit = '100';
        this.debounceTimer = null;
        
        this.init();
    }

    init() {
        this.tooltip = document.getElementById('tooltip');
        this.setupControls();
        this.initGlobe();
        this.loadData();
        this.setupResizeHandler();
    }

    setupControls() {
        const airlineSelect = document.getElementById('airline-select');
        const routeFilter = document.getElementById('route-filter');

        airlineSelect.addEventListener('change', (e) => {
            this.currentAirline = e.target.value;
            this.updateVisualization();
        });

        routeFilter.addEventListener('change', (e) => {
            this.currentRouteLimit = e.target.value;
            this.updateVisualization();
        });
    }

    setupResizeHandler() {
        window.addEventListener('resize', () => {
            if (this.debounceTimer) {
                clearTimeout(this.debounceTimer);
            }
            this.debounceTimer = setTimeout(() => {
                const width = window.innerWidth;
                const height = window.innerHeight;
                if (this.globe) {
                    this.globe.resize(width, height);
                }
            }, 250);
        });
    }

    initGlobe() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        this.globe = new GlobeRenderer('globe', width, height);
    }

    async loadData() {
        try {
            await this.dataManager.loadAllData();
            this.globe.setDataManager(this.dataManager);
            this.populateAirlineDropdown();
            this.updateVisualization();
            this.hideLoading();
        } catch (error) {
            console.error('Failed to load data:', error);
            this.showError('数据加载失败，请刷新页面重试');
        }
    }

    populateAirlineDropdown() {
        const airlineSelect = document.getElementById('airline-select');
        const activeAirlines = this.dataManager.getActiveAirlines();

        activeAirlines.forEach(airline => {
            const option = document.createElement('option');
            option.value = airline.iata;
            option.textContent = `${airline.name} (${airline.iata})`;
            airlineSelect.appendChild(option);
        });
    }

    updateVisualization() {
        const filteredRoutes = this.dataManager.getFilteredRoutes(
            this.currentAirline,
            this.currentRouteLimit
        );

        const visibleAirports = this.dataManager.getVisibleAirports(filteredRoutes);
        const frequencyScale = this.dataManager.getRouteFrequencyScale();

        this.updateStats(visibleAirports.length, filteredRoutes.length);

        this.globe.drawRoutes(filteredRoutes, frequencyScale);
        this.globe.drawAirports(
            visibleAirports,
            (event, airport) => this.onAirportHover(event, airport),
            (event, airport) => this.onAirportLeave(event, airport)
        );
    }

    updateStats(airportCount, routeCount) {
        document.getElementById('airport-count').textContent = airportCount;
        document.getElementById('route-count').textContent = routeCount;
    }

    onAirportHover(event, airport) {
        this.globe.highlightAirport(airport.iata);
        this.globe.highlightConnectedRoutes(airport.iata);
        this.showTooltip(event, airport);
    }

    onAirportLeave(event, airport) {
        this.globe.clearHighlights();
        this.hideTooltip();
    }

    showTooltip(event, airport) {
        const connections = this.dataManager.getAirportConnectionsCount(airport.iata);
        
        const tooltipHtml = `
            <div class="tooltip-header">
                <span class="tooltip-iata">${airport.iata}</span>
                <div>
                    <div class="tooltip-city">${airport.city}</div>
                    <div class="tooltip-country">${airport.country}</div>
                </div>
            </div>
            <div class="tooltip-content">
                <div class="tooltip-row">
                    <span class="tooltip-label">机场名称</span>
                    <span class="tooltip-value">${airport.name}</span>
                </div>
                <div class="tooltip-row">
                    <span class="tooltip-label">连通城市数</span>
                    <span class="tooltip-value highlight">${connections}</span>
                </div>
                <div class="tooltip-row">
                    <span class="tooltip-label">纬度 / 经度</span>
                    <span class="tooltip-value">${airport.lat.toFixed(2)}° / ${airport.lng.toFixed(2)}°</span>
                </div>
            </div>
        `;

        this.tooltip.innerHTML = tooltipHtml;
        this.tooltip.classList.add('visible');

        this.positionTooltip(event);
    }

    positionTooltip(event) {
        const tooltipRect = this.tooltip.getBoundingClientRect();
        const container = document.querySelector('.globe-container').getBoundingClientRect();
        
        let x = event.clientX + 20;
        let y = event.clientY + 20;

        if (x + tooltipRect.width > container.right) {
            x = event.clientX - tooltipRect.width - 20;
        }
        if (y + tooltipRect.height > container.bottom) {
            y = event.clientY - tooltipRect.height - 20;
        }

        this.tooltip.style.left = `${x}px`;
        this.tooltip.style.top = `${y}px`;
    }

    hideTooltip() {
        this.tooltip.classList.remove('visible');
    }

    hideLoading() {
        const loading = document.getElementById('loading');
        loading.classList.add('hidden');
    }

    showError(message) {
        const loading = document.getElementById('loading');
        loading.innerHTML = `<div class="loading-text">❌ ${message}</div>`;
    }
}

let onRouteHover = null;
let onRouteLeave = null;

document.addEventListener('DOMContentLoaded', () => {
    window.app = new FlightNetworkApp();
});
