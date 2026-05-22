class GlobeRenderer {
    constructor(containerId, width, height) {
        this.containerId = containerId;
        this.width = width;
        this.height = height;
        this.svg = null;
        this.projection = null;
        this.path = null;
        this.graticule = null;
        this.rotation = [0, 0, 0];
        this.isDragging = false;
        this.lastMousePosition = null;
        this.scale = 1;
        this.groups = {};
        this.dataManager = null;
        
        this.init();
    }

    init() {
        this.svg = d3.select(`#${this.containerId}`)
            .attr('width', this.width)
            .attr('height', this.height)
            .attr('viewBox', `0 0 ${this.width} ${this.height}`)
            .attr('preserveAspectRatio', 'xMidYMid meet');

        const defs = this.svg.append('defs');

        defs.append('radialGradient')
            .attr('id', 'oceanGradient')
            .attr('cx', '40%')
            .attr('cy', '40%')
            .selectAll('stop')
            .data([
                { offset: '0%', color: '#1a3a5c' },
                { offset: '50%', color: '#0d2847' },
                { offset: '100%', color: '#081a2e' }
            ])
            .enter().append('stop')
            .attr('offset', d => d.offset)
            .attr('stop-color', d => d.color);

        defs.append('radialGradient')
            .attr('id', 'atmosphereGradient')
            .attr('cx', '50%')
            .attr('cy', '50%')
            .selectAll('stop')
            .data([
                { offset: '70%', color: 'transparent' },
                { offset: '85%', color: 'rgba(0, 212, 255, 0.1)' },
                { offset: '100%', color: 'rgba(0, 212, 255, 0.3)' }
            ])
            .enter().append('stop')
            .attr('offset', d => d.offset)
            .attr('stop-color', d => d.color);

        const centerX = this.width / 2;
        const centerY = this.height / 2;
        const scale = Math.min(this.width, this.height) * 0.45;

        this.projection = d3.geoOrthographic()
            .scale(scale)
            .translate([centerX, centerY])
            .rotate(this.rotation)
            .precision(0.1);

        this.path = d3.geoPath().projection(this.projection);
        this.graticule = d3.geoGraticule();

        this.groups.atmosphere = this.svg.append('g').attr('class', 'atmosphere-group');
        this.groups.ocean = this.svg.append('g').attr('class', 'ocean-group');
        this.groups.graticule = this.svg.append('g').attr('class', 'graticule-group');
        this.groups.land = this.svg.append('g').attr('class', 'land-group');
        this.groups.routes = this.svg.append('g').attr('class', 'routes-group');
        this.groups.airports = this.svg.append('g').attr('class', 'airports-group');

        this.setupInteraction();
        this.drawBaseGlobe();
    }

    setupInteraction() {
        const self = this;

        this.svg.on('mousedown', function(event) {
            self.isDragging = true;
            self.lastMousePosition = [event.clientX, event.clientY];
            d3.select(this).style('cursor', 'grabbing');
        });

        d3.select(document).on('mousemove', function(event) {
            if (self.isDragging && self.lastMousePosition) {
                const dx = event.clientX - self.lastMousePosition[0];
                const dy = event.clientY - self.lastMousePosition[1];
                
                const sensitivity = 0.25;
                self.rotation[0] += dx * sensitivity;
                self.rotation[1] -= dy * sensitivity;
                
                self.rotation[1] = Math.max(-90, Math.min(90, self.rotation[1]));
                
                self.updateProjection();
                self.lastMousePosition = [event.clientX, event.clientY];
            }
        });

        d3.select(document).on('mouseup', function() {
            self.isDragging = false;
            self.svg.style('cursor', 'grab');
        });

        this.svg.on('wheel', function(event) {
            event.preventDefault();
            const scaleFactor = event.deltaY > 0 ? 0.95 : 1.05;
            const currentScale = self.projection.scale();
            const newScale = Math.max(100, Math.min(currentScale * 2, currentScale * scaleFactor));
            self.projection.scale(newScale);
            self.updateProjection();
        });

        let autoRotate = true;
        let animationId = null;

        const animate = () => {
            if (autoRotate && !self.isDragging) {
                self.rotation[0] += 0.05;
                self.updateProjection();
            }
            animationId = requestAnimationFrame(animate);
        };

        animate();

        this.svg.on('mouseenter', () => { autoRotate = false; })
                .on('mouseleave', () => { autoRotate = true; });
    }

    async drawBaseGlobe() {
        try {
            const world = await this.loadWorldData();
            
            const centerX = this.width / 2;
            const centerY = this.height / 2;
            const radius = this.projection.scale();

            this.groups.atmosphere.append('circle')
                .attr('class', 'atmosphere')
                .attr('cx', centerX)
                .attr('cy', centerY)
                .attr('r', radius * 1.1);

            this.groups.ocean.append('circle')
                .attr('class', 'ocean')
                .attr('cx', centerX)
                .attr('cy', centerY)
                .attr('r', radius);

            this.groups.graticule.append('path')
                .attr('class', 'graticule')
                .datum(this.graticule)
                .attr('d', this.path);

            if (world && world.objects) {
                this.groups.land.selectAll('.land')
                    .data(topojson.feature(world, world.objects.countries).features)
                    .enter().append('path')
                    .attr('class', 'land')
                    .attr('d', this.path);
            }
        } catch (error) {
            console.warn('Could not load world map, using simplified globe:', error);
            this.drawSimpleGlobe();
        }
    }

    async loadWorldData() {
        try {
            const response = await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json');
            if (response.ok) {
                return response.json();
            }
        } catch (e) {
            console.log('Using offline mode for globe');
        }
        return null;
    }

    drawSimpleGlobe() {
        const centerX = this.width / 2;
        const centerY = this.height / 2;
        const radius = this.projection.scale();

        this.groups.ocean.selectAll('*').remove();
        this.groups.land.selectAll('*').remove();

        this.groups.ocean.append('circle')
            .attr('class', 'ocean')
            .attr('cx', centerX)
            .attr('cy', centerY)
            .attr('r', radius);

        const latitudes = [-60, -30, 0, 30, 60];
        const longitudes = [-120, -60, 0, 60, 120];

        const gridData = [];
        latitudes.forEach(lat => {
            const coords = [];
            for (let lng = -180; lng <= 180; lng += 10) {
                coords.push([lng, lat]);
            }
            gridData.push({ type: 'LineString', coordinates: coords });
        });

        longitudes.forEach(lng => {
            const coords = [];
            for (let lat = -90; lat <= 90; lat += 10) {
                coords.push([lng, lat]);
            }
            gridData.push({ type: 'LineString', coordinates: coords });
        });

        this.groups.land.selectAll('.grid-line')
            .data(gridData)
            .enter().append('path')
            .attr('class', 'graticule')
            .attr('d', this.path);
    }

    updateProjection() {
        this.projection.rotate(this.rotation);
        
        const radius = this.projection.scale();
        const centerX = this.width / 2;
        const centerY = this.height / 2;

        this.groups.atmosphere.select('circle')
            .attr('cx', centerX)
            .attr('cy', centerY)
            .attr('r', radius * 1.1);

        this.groups.ocean.select('circle')
            .attr('cx', centerX)
            .attr('cy', centerY)
            .attr('r', radius);

        this.groups.graticule.selectAll('.graticule')
            .attr('d', this.path);

        this.groups.land.selectAll('.land')
            .attr('d', this.path);

        this.groups.land.selectAll('.grid-line')
            .attr('d', this.path);

        this.updateRoutes();
        this.updateAirports();
    }

    setDataManager(dataManager) {
        this.dataManager = dataManager;
    }

    drawRoutes(routes, frequencyScale) {
        const self = this;
        
        const routeLines = routes.map(route => {
            const sourceAirport = this.dataManager.getAirportByIata(route.source);
            const destAirport = this.dataManager.getAirportByIata(route.dest);
            
            if (!sourceAirport || !destAirport) return null;

            return {
                type: 'LineString',
                coordinates: [
                    [sourceAirport.lng, sourceAirport.lat],
                    [destAirport.lng, destAirport.lat]
                ],
                route: route,
                source: sourceAirport,
                dest: destAirport
            };
        }).filter(r => r !== null);

        this.groups.routes.selectAll('.route')
            .data(routeLines, d => `${d.route.source}-${d.route.dest}-${d.route.airline}`)
            .join(
                enter => enter.append('path')
                    .attr('class', 'route')
                    .attr('d', d => this.path(d))
                    .attr('stroke-width', d => frequencyScale(d.route.frequency))
                    .style('opacity', 0)
                    .call(enter => enter.transition()
                        .duration(800)
                        .delay((d, i) => i * 5)
                        .style('opacity', 0.6)
                    )
                    .on('mouseenter', function(event, d) {
                        if (typeof onRouteHover === 'function') {
                            onRouteHover(event, d);
                        }
                        d3.select(this).style('opacity', 1);
                    })
                    .on('mouseleave', function(event, d) {
                        if (typeof onRouteLeave === 'function') {
                            onRouteLeave(event, d);
                        }
                        d3.select(this).style('opacity', 0.6);
                    }),
                update => update
                    .attr('stroke-width', d => frequencyScale(d.route.frequency))
                    .attr('d', d => this.path(d)),
                exit => exit
                    .transition()
                    .duration(300)
                    .style('opacity', 0)
                    .remove()
            );
    }

    updateRoutes() {
        this.groups.routes.selectAll('.route')
            .attr('d', d => this.path(d));
    }

    drawAirports(airports, onHover, onLeave) {
        const self = this;

        const airportGroups = this.groups.airports.selectAll('.airport')
            .data(airports, d => d.iata);

        airportGroups.join(
            enter => {
                const group = enter.append('g')
                    .attr('class', 'airport')
                    .attr('data-iata', d => d.iata)
                    .on('mouseenter', function(event, d) {
                        d3.select(this).raise();
                        if (onHover) onHover(event, d, this);
                    })
                    .on('mouseleave', function(event, d) {
                        if (onLeave) onLeave(event, d, this);
                    });

                group.append('circle')
                    .attr('r', d => {
                        const size = Math.sqrt(d.connections || 1) * 1.5;
                        return Math.max(2, Math.min(6, size));
                    })
                    .style('opacity', 0)
                    .transition()
                    .duration(600)
                    .delay((d, i) => i * 2)
                    .style('opacity', 1);

                group.append('text')
                    .attr('dy', -8)
                    .text(d => d.iata);

                return group;
            },
            update => update,
            exit => exit
                .transition()
                .duration(300)
                .style('opacity', 0)
                .remove()
        );

        this.updateAirports();
    }

    updateAirports() {
        const self = this;

        this.groups.airports.selectAll('.airport')
            .each(function(d) {
                const coords = self.projection([d.lng, d.lat]);
                if (coords && isFinite(coords[0]) && isFinite(coords[1])) {
                    const isVisible = self.isPointVisible(d.lng, d.lat);
                    d3.select(this)
                        .attr('transform', `translate(${coords[0]}, ${coords[1]})`)
                        .style('opacity', isVisible ? 1 : 0)
                        .style('pointer-events', isVisible ? 'auto' : 'none');
                } else {
                    d3.select(this).style('opacity', 0).style('pointer-events', 'none');
                }
            });
    }

    isPointVisible(lng, lat) {
        const [x, y, z] = this.sphericalToCartesian(lng, lat);
        const rotation = this.rotation.map(d => d * Math.PI / 180);
        
        const [rx, ry, rz] = rotation;
        let px = x;
        let py = y * Math.cos(-rx) - z * Math.sin(-rx);
        let pz = y * Math.sin(-rx) + z * Math.cos(-rx);
        
        let nx = px * Math.cos(-ry) + pz * Math.sin(-ry);
        let ny = py;
        let nz = -px * Math.sin(-ry) + pz * Math.cos(-ry);
        
        return nz > 0;
    }

    sphericalToCartesian(lng, lat) {
        const λ = lng * Math.PI / 180;
        const φ = lat * Math.PI / 180;
        return [
            Math.cos(φ) * Math.cos(λ),
            Math.cos(φ) * Math.sin(λ),
            Math.sin(φ)
        ];
    }

    highlightAirport(iata) {
        this.groups.airports.selectAll('.airport')
            .classed('highlighted', d => d.iata === iata);
    }

    clearHighlights() {
        this.groups.airports.selectAll('.airport').classed('highlighted', false);
        this.groups.routes.selectAll('.route').classed('highlighted', false);
    }

    highlightConnectedRoutes(airportIata) {
        this.groups.routes.selectAll('.route')
            .classed('highlighted', d => 
                d.route.source === airportIata || d.route.dest === airportIata
            );
    }

    resize(width, height) {
        this.width = width;
        this.height = height;

        this.svg
            .attr('width', width)
            .attr('height', height)
            .attr('viewBox', `0 0 ${width} ${height}`);

        const centerX = width / 2;
        const centerY = height / 2;
        const scale = Math.min(width, height) * 0.45;

        this.projection
            .scale(scale)
            .translate([centerX, centerY]);

        this.updateProjection();
    }
}
