/**
 * HYBRID.GRID - Microgrid Simulation & Sizing Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // --- STATE VARIABLES ---
    let solarSize = 5.0; // kW
    let windSize = 3.0;  // kW
    let batteryCapacity = 10.0; // kWh
    let batteryEnergy = 5.0;    // kWh (starts at 50% SOC)
    const batteryMaxChargeRate = 3.0; // kW
    const batteryMaxDischargeRate = 4.0; // kW

    // Input States
    let solarIrradiance = 75; // %
    let windSpeed = 12;      // m/s
    let houseLoad = 3.5;      // kW

    // Chart Configuration
    let chartInstance = null;
    const maxChartDataPoints = 20;
    const chartLabels = Array.from({length: maxChartDataPoints}, (_, i) => `${maxChartDataPoints - i}s ago`);
    const solarHistory = Array(maxChartDataPoints).fill(0);
    const windHistory = Array(maxChartDataPoints).fill(0);
    const batteryHistory = Array(maxChartDataPoints).fill(50);
    const loadHistory = Array(maxChartDataPoints).fill(3.5);
    const gridHistory = Array(maxChartDataPoints).fill(0);

    // --- DOM ELEMENTS ---
    // Sliders & Controls
    const inputSolar = document.getElementById('input-solar');
    const inputWind = document.getElementById('input-wind');
    const inputLoad = document.getElementById('input-load');
    const inputBatStart = document.getElementById('input-bat-start');
    const btnResetSim = document.getElementById('btn-reset-sim');

    // Values Display
    const valSolar = document.getElementById('val-solar');
    const valWind = document.getElementById('val-wind');
    const valLoad = document.getElementById('val-load');
    const valBatStart = document.getElementById('val-bat-start');

    // Telemetry Elements
    const teleSolar = document.getElementById('tele-solar');
    const teleWind = document.getElementById('tele-wind');
    const teleBat = document.getElementById('tele-bat');
    const teleGrid = document.getElementById('tele-grid');
    const statusWind = document.getElementById('status-wind');
    const statusBat = document.getElementById('status-bat');
    const statusGrid = document.getElementById('status-grid');

    // SVG Schematic Elements
    const svgBatLevel = document.getElementById('svg-bat-level');
    const svgBatPercentage = document.getElementById('svg-bat-percentage');
    const windBlades = document.getElementById('wind-blades');
    const flowSolar = document.getElementById('flow-solar-controller');
    const flowWind = document.getElementById('flow-wind-controller');
    const flowBattery = document.getElementById('flow-controller-battery');
    const flowHouse = document.getElementById('flow-controller-house');
    const flowGrid = document.getElementById('flow-controller-grid');
    const controllerCore = document.getElementById('controller-core');

    // Configurator Elements
    const sizingForm = document.getElementById('sizing-form');
    const resultsPlaceholder = document.getElementById('results-placeholder');
    const resultsContent = document.getElementById('results-content');
    const resSolarSize = document.getElementById('res-solar-size');
    const resSolarPanels = document.getElementById('res-solar-panels');
    const resWindSize = document.getElementById('res-wind-size');
    const resWindTurbines = document.getElementById('res-wind-turbines');
    const resBatSize = document.getElementById('res-bat-size');
    const resBatType = document.getElementById('res-bat-type');
    const resTotalCost = document.getElementById('res-total-cost');
    const resNetSub = document.getElementById('res-net-sub');
    const resAnnualSavings = document.getElementById('res-annual-savings');
    const resPayback = document.getElementById('res-payback');
    const resRoiProgress = document.getElementById('res-roi-progress');
    const resCo2Offset = document.getElementById('res-co2-offset');
    const resTreesOffset = document.getElementById('res-trees-offset');
    const btnApplySim = document.getElementById('btn-apply-sim');

    // Calculated Configurator Storage (for applying to simulator)
    let calcSolarSize = 5.0;
    let calcWindSize = 3.0;
    let calcBatteryCapacity = 10.0;

    // --- CHART MANAGEMENT ---
    function initChart() {
        const ctx = document.getElementById('simChart').getContext('2d');
        
        // Custom styling for Chart
        Chart.defaults.color = '#9ca3af';
        Chart.defaults.font.family = "'Inter', sans-serif";
        
        chartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: chartLabels,
                datasets: [
                    {
                        label: 'Solar Gen (kW)',
                        data: solarHistory,
                        borderColor: '#fbbf24',
                        backgroundColor: 'rgba(251, 191, 36, 0.05)',
                        borderWidth: 2,
                        tension: 0.3,
                        fill: true,
                        pointRadius: 0
                    },
                    {
                        label: 'Wind Gen (kW)',
                        data: windHistory,
                        borderColor: '#22d3ee',
                        backgroundColor: 'rgba(34, 211, 238, 0.05)',
                        borderWidth: 2,
                        tension: 0.3,
                        fill: true,
                        pointRadius: 0
                    },
                    {
                        label: 'Home Load (kW)',
                        data: loadHistory,
                        borderColor: '#ec4899',
                        backgroundColor: 'rgba(236, 72, 153, 0.05)',
                        borderWidth: 2,
                        tension: 0.3,
                        fill: true,
                        pointRadius: 0
                    },
                    {
                        label: 'Grid Exch (kW)',
                        data: gridHistory,
                        borderColor: '#a78bfa',
                        backgroundColor: 'rgba(167, 139, 250, 0.05)',
                        borderWidth: 2,
                        tension: 0.3,
                        pointRadius: 0
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            boxWidth: 12,
                            font: { size: 11 }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { display: false }
                    },
                    y: {
                        min: -8,
                        max: 12,
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: { font: { size: 10 } }
                    }
                }
            }
        });
    }

    function updateChart(solarVal, windVal, loadVal, gridVal) {
        if (!chartInstance) return;

        // Push new values and shift older ones
        solarHistory.push(solarVal);
        solarHistory.shift();

        windHistory.push(windVal);
        windHistory.shift();

        loadHistory.push(loadVal);
        loadHistory.shift();

        gridHistory.push(gridVal);
        gridHistory.shift();

        chartInstance.update('none'); // Update without transition animation for speed
    }

    // --- WIND POWER CAPACITY MATHEMATICAL CURVE ---
    function calculateWindPower(speed, size) {
        if (speed < 3.0) return 0.0; // Cut-in speed
        if (speed > 25.0) return 0.0; // Cut-out safety shutdown
        if (speed >= 12.0) return size; // Rated output power capacity
        
        // Cubic power increase between cut-in and rated speeds
        const fraction = (speed - 3.0) / 9.0;
        return size * Math.pow(fraction, 2.5);
    }

    // --- SIMULATION TICK LOOP (runs every 1 second) ---
    function simulationTick() {
        // 1. Calculate generation metrics
        const solarGen = solarSize * (solarIrradiance / 100);
        const windGen = calculateWindPower(windSpeed, windSize);
        const totalGen = solarGen + windGen;
        
        // Net power balance (Generation minus Load consumption)
        const netBalance = totalGen - houseLoad;
        let gridExchange = 0.0;
        let batterySoc = (batteryEnergy / batteryCapacity) * 100;
        let batteryStatusText = "Idle";
        let gridStatusText = "Balanced";
        let controllerGlow = '#ffffff';

        // Time step: 1 second = 1 / 3600 of an hour
        const hourStep = 1.0 / 3600.0;

        if (netBalance > 0) {
            // SURPLUS GENERATION SCENARIO
            const surplus = netBalance;
            const maxChargePossible = (1.0 - (batteryEnergy / batteryCapacity)) * batteryCapacity;
            
            if (maxChargePossible > 0.001) {
                // Charge the battery
                const chargeRate = Math.min(surplus, batteryMaxChargeRate);
                batteryEnergy += chargeRate * hourStep;
                batteryEnergy = Math.min(batteryEnergy, batteryCapacity);
                
                // Excess surplus goes to grid
                const excessToGrid = surplus - chargeRate;
                gridExchange = -excessToGrid; // Negative represents export
                
                batteryStatusText = `Charging (+${chargeRate.toFixed(1)} kW)`;
                controllerGlow = 'var(--color-battery)';
            } else {
                // Battery is completely full, export all surplus to grid
                gridExchange = -surplus;
                batteryStatusText = "Battery Full";
                controllerGlow = 'var(--color-solar)';
            }
        } else {
            // DEFICIT GENERATION SCENARIO (Load exceeds immediate solar/wind output)
            const deficit = Math.abs(netBalance);
            const usableBatteryEnergy = batteryEnergy - (batteryCapacity * 0.20); // Maintain 20% min DoD buffer

            if (usableBatteryEnergy > 0.001) {
                // Discharge battery to cover deficit
                const dischargeRate = Math.min(deficit, batteryMaxDischargeRate, usableBatteryEnergy / hourStep);
                batteryEnergy -= dischargeRate * hourStep;
                batteryEnergy = Math.max(batteryEnergy, batteryCapacity * 0.20);
                
                // Remaining deficit after battery discharging must come from the utility grid
                const remainingDeficit = deficit - dischargeRate;
                gridExchange = remainingDeficit;
                
                batteryStatusText = `Discharging (-${dischargeRate.toFixed(1)} kW)`;
                controllerGlow = 'var(--color-house)';
            } else {
                // Battery depleted, pull all deficit from utility grid
                gridExchange = deficit;
                batteryStatusText = "Depleted (20% Min)";
                controllerGlow = 'var(--color-grid)';
            }
        }

        // Adjust battery level and SOC safety rounding
        batterySoc = (batteryEnergy / batteryCapacity) * 100;
        if (batterySoc < 20.01) batterySoc = 20.0; // Hard clamp for display visual consistency

        // Determine Grid Status text
        if (gridExchange > 0.1) {
            gridStatusText = `Importing (${gridExchange.toFixed(1)} kW)`;
        } else if (gridExchange < -0.1) {
            gridStatusText = `Exporting (${Math.abs(gridExchange).toFixed(1)} kW)`;
        } else {
            gridStatusText = "Balanced";
        }

        // --- UPDATE TELEMETRY PANELS ---
        teleSolar.innerText = `${solarGen.toFixed(2)} kW`;
        teleWind.innerText = `${windGen.toFixed(2)} kW`;
        teleBat.innerText = `${batterySoc.toFixed(1)}%`;
        teleGrid.innerText = `${Math.abs(gridExchange).toFixed(2)} kW`;

        // Update active class colors based on net exchange
        const gridCard = document.querySelector('.card-grid');
        gridCard.className = 'glass-card tele-card card-grid'; // Reset classes
        if (gridExchange > 0.1) {
            statusGrid.className = 'tele-status status-grid-draw';
            gridCard.classList.add('glow-grid-active');
        } else if (gridExchange < -0.1) {
            statusGrid.className = 'tele-status status-warning';
        } else {
            statusGrid.className = 'tele-status status-neutral';
        }
        statusGrid.innerText = gridStatusText;

        // Battery Status classes
        if (batteryStatusText.includes('Charging')) {
            statusBat.className = 'tele-status status-active';
        } else if (batteryStatusText.includes('Discharging')) {
            statusBat.className = 'tele-status status-warning';
        } else {
            statusBat.className = 'tele-status status-neutral';
        }
        statusBat.innerText = batteryStatusText;

        // Wind Status text update
        if (windSpeed < 3.0) {
            statusWind.innerText = "Wind Idle (<3m/s)";
            statusWind.className = 'tele-status status-neutral';
        } else if (windSpeed > 25.0) {
            statusWind.innerText = "Shutdown (>25m/s)";
            statusWind.className = 'tele-status status-warning';
        } else {
            statusWind.innerText = "Generating";
            statusWind.className = 'tele-status status-active';
        }

        // --- UPDATE SVG GRAPHICS ---
        // 1. Wind Blade Rotation animation length
        if (windSpeed >= 3.0 && windSpeed <= 25.0) {
            // Speed blade animation proportional to wind velocity
            const animationDuration = (35.0 / windSpeed);
            windBlades.style.animation = `rotateBlades ${animationDuration.toFixed(2)}s linear infinite`;
        } else {
            windBlades.style.animation = 'none';
        }

        // 2. SVG Battery Meter height/width update (max visual bar width is 24px)
        const visualBarWidth = (batterySoc / 100.0) * 24.0;
        svgBatLevel.setAttribute('width', visualBarWidth.toFixed(1));
        svgBatPercentage.textContent = `${Math.round(batterySoc)}%`;

        // Smooth color shifts based on SOC status
        if (batterySoc <= 20) {
            svgBatLevel.setAttribute('fill', '#ef4444');
            svgBatPercentage.setAttribute('fill', '#ef4444');
        } else if (batterySoc < 40) {
            svgBatLevel.setAttribute('fill', '#fbbf24');
            svgBatPercentage.setAttribute('fill', '#fbbf24');
        } else {
            svgBatLevel.setAttribute('fill', '#10b981');
            svgBatPercentage.setAttribute('fill', '#10b981');
        }

        // 3. Controller Core Glow Filter adjustments
        controllerCore.style.stroke = controllerGlow;
        controllerCore.style.filter = `drop-shadow(0 0 8px ${controllerGlow})`;

        // 4. SVG Flow Speed & Direction Animation Adjustments
        // Solar Flow particles
        if (solarGen > 0.05) {
            flowSolar.style.display = 'block';
            flowSolar.style.animationDuration = `${(8 / solarGen).toFixed(1)}s`;
        } else {
            flowSolar.style.display = 'none';
        }

        // Wind Flow particles
        if (windGen > 0.05) {
            flowWind.style.display = 'block';
            flowWind.style.animationDuration = `${(8 / windGen).toFixed(1)}s`;
        } else {
            flowWind.style.display = 'none';
        }

        // Home Flow particles
        if (houseLoad > 0.05) {
            flowHouse.style.display = 'block';
            flowHouse.style.animationDuration = `${(8 / houseLoad).toFixed(1)}s`;
        } else {
            flowHouse.style.display = 'none';
        }

        // Battery Flow particles (bi-directional)
        if (batteryStatusText.includes('Charging')) {
            const chargeRate = Math.min(surplus, batteryMaxChargeRate);
            flowBattery.style.display = 'block';
            flowBattery.style.animationDirection = 'normal';
            flowBattery.style.animationDuration = `${(8 / chargeRate).toFixed(1)}s`;
        } else if (batteryStatusText.includes('Discharging')) {
            const dischargeRate = Math.min(deficit, batteryMaxDischargeRate);
            flowBattery.style.display = 'block';
            flowBattery.style.animationDirection = 'reverse';
            flowBattery.style.animationDuration = `${(8 / dischargeRate).toFixed(1)}s`;
        } else {
            flowBattery.style.display = 'none';
        }

        // Grid Flow particles (bi-directional)
        if (gridExchange > 0.05) {
            // Importing power from grid to home controller
            flowGrid.style.display = 'block';
            flowGrid.style.animationDirection = 'reverse';
            flowGrid.style.animationDuration = `${(8 / gridExchange).toFixed(1)}s`;
        } else if (gridExchange < -0.05) {
            // Exporting surplus power back to grid
            flowGrid.style.display = 'block';
            flowGrid.style.animationDirection = 'normal';
            flowGrid.style.animationDuration = `${(8 / Math.abs(gridExchange)).toFixed(1)}s`;
        } else {
            flowGrid.style.display = 'none';
        }

        // --- UPDATE CHART ---
        updateChart(solarGen, windGen, houseLoad, gridExchange);
    }

    // --- SETUP CONTROLS INTERACTIVE HANDLERS ---
    inputSolar.addEventListener('input', (e) => {
        solarIrradiance = parseInt(e.target.value);
        valSolar.innerText = `${solarIrradiance}%`;
    });

    inputWind.addEventListener('input', (e) => {
        windSpeed = parseFloat(e.target.value);
        valWind.innerText = `${windSpeed.toFixed(1)} m/s`;
    });

    inputLoad.addEventListener('input', (e) => {
        houseLoad = parseFloat(e.target.value);
        valLoad.innerText = `${houseLoad.toFixed(1)} kW`;
    });

    inputBatStart.addEventListener('input', (e) => {
        const targetSoc = parseInt(e.target.value);
        batteryEnergy = batteryCapacity * (targetSoc / 100);
        valBatStart.innerText = `${targetSoc}%`;
    });

    btnResetSim.addEventListener('click', () => {
        inputSolar.value = 75;
        inputWind.value = 12;
        inputLoad.value = 3.5;
        inputBatStart.value = 50;

        solarIrradiance = 75;
        windSpeed = 12;
        houseLoad = 3.5;
        batteryEnergy = batteryCapacity * 0.5;

        valSolar.innerText = '75%';
        valWind.innerText = '12.0 m/s';
        valLoad.innerText = '3.5 kW';
        valBatStart.innerText = '50%';
    });

    // --- SIZING CONFIGURATOR EQUATIONS & FORM ---
    sizingForm.addEventListener('submit', (e) => {
        e.preventDefault();

        // 1. Gather inputs
        const monthlyBill = parseFloat(document.getElementById('monthly-bill').value);
        const envProfile = document.getElementById('env-profile').value;
        const autonomyTarget = parseFloat(document.querySelector('input[name="autonomy"]:checked').value);

        // 2. Engineering Equations Sizing Logic
        // Translate bill cost into energy consumption (kWh)
        const avgGridCost = 0.16; // $ per kWh
        const monthlyKwh = monthlyBill / avgGridCost;
        const dailyKwh = monthlyKwh / 30.0;

        // Profile adjustment ratios
        let solarCapFactor = 0.15;
        let windCapFactor = 0.20;
        let solarRatio = 0.6; // Split percentage between solar and wind to hit goal
        let windRatio = 0.4;

        switch(envProfile) {
            case 'sunny':
                solarCapFactor = 0.22;
                windCapFactor = 0.05;
                solarRatio = 0.85;
                windRatio = 0.15;
                break;
            case 'windy':
                solarCapFactor = 0.13;
                windCapFactor = 0.35;
                solarRatio = 0.25;
                windRatio = 0.75;
                break;
            case 'cloudy':
                solarCapFactor = 0.08;
                windCapFactor = 0.15;
                solarRatio = 0.20;
                windRatio = 0.80;
                break;
            case 'temperate':
            default:
                solarCapFactor = 0.16;
                windCapFactor = 0.18;
                solarRatio = 0.60;
                windRatio = 0.40;
                break;
        }

        const autonomyFraction = autonomyTarget / 100.0;
        const dailyTargetKwh = dailyKwh * autonomyFraction;

        // Sizing PV capacity: Size = target kWh output / (24 hours * capacityFactor)
        calcSolarSize = (dailyTargetKwh * solarRatio) / (24.0 * solarCapFactor);
        // Sizing Wind capacity
        calcWindSize = (dailyTargetKwh * windRatio) / (24.0 * windCapFactor);

        // Cap wind turbine size at 0 if the wind resource is basically non-existent (sunny profile or wind size < 0.2kW)
        if (calcWindSize < 0.3) calcWindSize = 0.0;
        if (calcSolarSize < 0.3) calcSolarSize = 0.0;

        // Sizing battery bank: Needs to cover ~12 hours of the daily target load, plus a safety margin multiplier
        // A larger autonomy target demands higher buffer capability to bridge consecutive weatherless days
        const autonomyBufferFactor = autonomyTarget === 100 ? 1.5 : 1.1;
        calcBatteryCapacity = (dailyTargetKwh * 0.5) * autonomyBufferFactor;
        
        // Enforce safety limits
        calcSolarSize = Math.max(0, Math.min(50.0, calcSolarSize));
        calcWindSize = Math.max(0, Math.min(30.0, calcWindSize));
        calcBatteryCapacity = Math.max(2.0, Math.min(100.0, calcBatteryCapacity));

        // 3. Financial math
        const costSolarPerKw = 1500;
        const costWindPerKw = 2200;
        const costBatteryPerKwh = 550;

        const rawCost = (calcSolarSize * costSolarPerKw) + (calcWindSize * costWindPerKw) + (calcBatteryCapacity * costBatteryPerKwh);
        const federalTaxCredit = 0.30;
        const netCost = rawCost * (1 - federalTaxCredit);

        const annualSavings = (dailyKwh * 365.0) * autonomyFraction * avgGridCost;
        const paybackPeriod = netCost / annualSavings;

        // 4. Environmental CO2 Calculations (1 kWh grid power ≈ 0.4 kg CO2 equivalent)
        const co2SavingsKg = (dailyKwh * 365.0) * autonomyFraction * 0.40;
        const co2SavingsTons = co2SavingsKg / 1000.0;
        const treeAbsorptionCapacity = 21.8; // kg absorbed per year by mature tree
        const equivalentTrees = co2SavingsKg / treeAbsorptionCapacity;

        // 5. Render Sizing values back to UI
        resSolarSize.innerText = `${calcSolarSize.toFixed(1)} kWp`;
        resSolarPanels.innerText = `${Math.round(calcSolarSize * 1000 / 400)}x 400W Panels`;
        
        if (calcWindSize > 0) {
            resWindSize.innerText = `${calcWindSize.toFixed(1)} kW`;
            resWindTurbines.innerText = `${calcWindSize > 5 ? 'Multi-Turbine Array' : '1x Horizontal Axis'}`;
        } else {
            resWindSize.innerText = `0.0 kW`;
            resWindTurbines.innerText = `Not recommended`;
        }

        resBatSize.innerText = `${calcBatteryCapacity.toFixed(1)} kWh`;
        resBatType.innerText = `${calcBatteryCapacity > 30 ? 'Cabinet LiFePO4' : 'Wallmount Pack'}`;

        resTotalCost.innerText = `$${Math.round(netCost).toLocaleString()}`;
        resNetSub.innerText = `After 30% Tax Credit (Gross: $${Math.round(rawCost).toLocaleString()})`;
        resAnnualSavings.innerText = `$${Math.round(annualSavings).toLocaleString()}`;
        resPayback.innerText = `${paybackPeriod.toFixed(1)} Years`;

        // Render ROI meter progress
        const roiProgressPercentage = Math.min(100, Math.max(5, (10.0 / paybackPeriod) * 100));
        resRoiProgress.style.width = `${roiProgressPercentage}%`;

        resCo2Offset.innerText = `${co2SavingsTons.toFixed(1)} Tons`;
        resTreesOffset.innerText = `Equivalent to ~${Math.round(equivalentTrees)} trees`;

        // Reveal the content panel
        resultsPlaceholder.classList.add('hidden');
        resultsContent.classList.remove('hidden');

        // Scroll down slightly to make sure the user sees the output on mobile
        resultsContent.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    // --- APPLY CALCULATOR SIZING TO SIMULATOR VARIABLES ---
    btnApplySim.addEventListener('click', () => {
        // Copy state variables
        solarSize = calcSolarSize;
        windSize = calcWindSize;
        batteryCapacity = calcBatteryCapacity;
        batteryEnergy = batteryCapacity * 0.50; // Reset to 50% SOC charge

        // Update simulation telemetry cards maximum thresholds
        document.querySelector('.card-solar .tele-title').innerText = `Solar Gen (Sized: ${solarSize.toFixed(1)}kW)`;
        document.querySelector('.card-wind .tele-title').innerText = `Wind Gen (Sized: ${windSize.toFixed(1)}kW)`;
        document.querySelector('.card-battery .tele-title').innerText = `Battery SOC (Sized: ${batteryCapacity.toFixed(1)}kWh)`;

        // Reset inputs to default balancing states
        inputSolar.value = 75;
        inputWind.value = 12;
        inputLoad.value = 3.5;
        inputBatStart.value = 50;

        solarIrradiance = 75;
        windSpeed = 12;
        houseLoad = 3.5;

        valSolar.innerText = '75%';
        valWind.innerText = '12.0 m/s';
        valLoad.innerText = '3.5 kW';
        valBatStart.innerText = '50%';

        // Notify user via smooth visual glow state
        btnApplySim.innerText = "✓ System Configuration Applied!";
        btnApplySim.classList.remove('btn-outline');
        btnApplySim.classList.add('btn-primary');
        btnApplySim.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
        btnApplySim.style.boxShadow = '0 4px 14px rgba(16, 185, 129, 0.4)';

        setTimeout(() => {
            btnApplySim.innerText = "Apply Sizing to Simulator";
            btnApplySim.className = 'btn btn-outline btn-full';
            btnApplySim.style.background = '';
            btnApplySim.style.boxShadow = '';
        }, 3000);

        // Smooth scroll simulator section into viewport focus
        document.getElementById('simulator').scrollIntoView({ behavior: 'smooth' });
    });

    // --- KNOWLEDGE ACCORDION NAVIGATION TOGGLES ---
    const accordionTriggers = document.querySelectorAll('.accordion-trigger');
    accordionTriggers.forEach(trigger => {
        trigger.addEventListener('click', () => {
            const parentItem = trigger.parentElement;
            const isActive = parentItem.classList.contains('active');

            // Close all items
            document.querySelectorAll('.accordion-item').forEach(item => {
                item.classList.remove('active');
            });

            // Toggle selected item
            if (!isActive) {
                parentItem.classList.add('active');
            }
        });
    });

    // --- NAVBAR ACTIVE LINK SCROLLING ---
    const sections = document.querySelectorAll('section');
    const navLinks = document.querySelectorAll('.nav-link');

    window.addEventListener('scroll', () => {
        let currentSection = "";
        
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.clientHeight;
            if (pageYOffset >= (sectionTop - 150)) {
                currentSection = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${currentSection}`) {
                link.classList.add('active');
            }
        });
    });

    // --- DATABASE BACKEND SYNC FLOW ---
    let isLoggedIn = false;
    let currentUsername = "";
    let currentUserEmail = "";

    const saveForm = document.getElementById('save-config-form');
    const saveStatusMsg = document.getElementById('save-status-msg');
    const recentConfigsList = document.getElementById('recent-configs-list');

    // Sizing Table UI Elements
    const sizingTableTitle = document.getElementById('sizing-table-title');
    const sizingTableDesc = document.getElementById('sizing-table-desc');
    const thDesigner = document.getElementById('th-designer');
    const thActions = document.getElementById('th-actions');

    // Auth Form Elements
    const authModal = document.getElementById('auth-modal');
    const btnAuthTrigger = document.getElementById('btn-auth-trigger');
    const btnModalClose = document.getElementById('btn-modal-close');
    const tabLoginBtn = document.getElementById('tab-login-btn');
    const tabRegisterBtn = document.getElementById('tab-register-btn');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const authStatusMsg = document.getElementById('auth-status-msg');

    // --- SESSION AND AUTH REGISTRATION HANDLERS ---
    
    function checkUserSession() {
        fetch('check_session.php')
            .then(res => res.json())
            .then(res => {
                const navAuthContainer = document.getElementById('nav-auth-container');
                const recentSystemsContainer = document.getElementById('recent-systems-container');
                const saveConfigSection = document.getElementById('save-config-section');
                const saveConfigPromo = document.getElementById('save-config-promo');

                if (res.status === 'success' && res.logged_in) {
                    isLoggedIn = true;
                    currentUsername = res.username;
                    currentUserEmail = res.email;

                    // Update Navbar for Logged In User
                    navAuthContainer.innerHTML = `
                        <div class="nav-user-info">
                            <span class="nav-welcome">Hi, <span class="nav-username">${currentUsername}</span></span>
                            <a href="#" class="btn-logout" id="btn-logout-trigger">Sign Out</a>
                        </div>
                    `;

                    // Pre-fill and lock save configuration details
                    document.getElementById('save-username').value = currentUsername;
                    document.getElementById('save-username').disabled = true;
                    document.getElementById('save-email').value = currentUserEmail;
                    document.getElementById('save-email').disabled = true;

                    // Show private dashboard history and save settings, hide guest promo
                    if (recentSystemsContainer) recentSystemsContainer.classList.remove('hidden');
                    if (saveConfigSection) saveConfigSection.classList.remove('hidden');
                    if (saveConfigPromo) saveConfigPromo.classList.add('hidden');
                } else {
                    isLoggedIn = false;
                    currentUsername = "";
                    currentUserEmail = "";

                    // Reset Navbar for Guest
                    navAuthContainer.innerHTML = `
                        <button class="btn btn-sm btn-outline" id="btn-auth-trigger">Sign In</button>
                    `;

                    // Clear and unlock save fields
                    document.getElementById('save-username').value = "";
                    document.getElementById('save-username').disabled = false;
                    document.getElementById('save-email').value = "";
                    document.getElementById('save-email').disabled = false;

                    // Hide dashboard history and save settings, show guest login promo
                    if (recentSystemsContainer) recentSystemsContainer.classList.add('hidden');
                    if (saveConfigSection) saveConfigSection.classList.add('hidden');
                    if (saveConfigPromo) saveConfigPromo.classList.remove('hidden');
                }

                // Load appropriate configurations log feed
                loadRecentConfigs();
            })
            .catch(err => console.log('Session validation failed: ', err));
    }

    // Modal Helpers
    function openAuthModal() {
        authModal.classList.remove('hidden');
        authStatusMsg.style.display = 'none';
        loginForm.reset();
        registerForm.reset();
        showLoginTab();
    }

    function closeAuthModal() {
        authModal.classList.add('hidden');
    }

    function showLoginTab() {
        tabLoginBtn.classList.add('active');
        tabRegisterBtn.classList.remove('active');
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
        authStatusMsg.style.display = 'none';
    }

    function showRegisterTab() {
        tabRegisterBtn.classList.add('active');
        tabLoginBtn.classList.remove('active');
        registerForm.classList.remove('hidden');
        loginForm.classList.add('hidden');
        authStatusMsg.style.display = 'none';
    }

    // Bind modal triggers
    if (btnModalClose) btnModalClose.addEventListener('click', closeAuthModal);
    if (tabLoginBtn) tabLoginBtn.addEventListener('click', showLoginTab);
    if (tabRegisterBtn) tabRegisterBtn.addEventListener('click', showRegisterTab);

    // Auth overlays click to close
    window.addEventListener('click', (e) => {
        if (e.target === authModal) closeAuthModal();
        if (e.target && e.target.id === 'promo-login-link') {
            e.preventDefault();
            openAuthModal();
        }
    });

    // Event delegation for auth and logout buttons in navbar container
    const navAuthContainer = document.getElementById('nav-auth-container');
    if (navAuthContainer) {
        navAuthContainer.addEventListener('click', (e) => {
            if (e.target && e.target.id === 'btn-auth-trigger') {
                e.preventDefault();
                openAuthModal();
            }
            if (e.target && (e.target.id === 'btn-logout-trigger' || e.target.classList.contains('btn-logout'))) {
                e.preventDefault();
                handleLogout(e);
            }
        });
    }

    // Handle Login Submit
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            authStatusMsg.style.display = 'none';

            const payload = {
                username: document.getElementById('login-username').value,
                password: document.getElementById('login-password').value
            };

            fetch('login.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            .then(res => res.json())
            .then(res => {
                if (res.status === 'success') {
                    authStatusMsg.className = "save-status-message save-status-success";
                    authStatusMsg.innerText = "✓ Welcome back! Authenticating...";
                    authStatusMsg.style.display = 'block';
                    
                    setTimeout(() => {
                        closeAuthModal();
                        checkUserSession();
                    }, 1200);
                } else {
                    authStatusMsg.className = "save-status-message save-status-error";
                    authStatusMsg.innerText = "✗ " + res.message;
                    authStatusMsg.style.display = 'block';
                }
            })
            .catch(err => {
                authStatusMsg.className = "save-status-message save-status-error";
                authStatusMsg.innerText = "✗ Auth failed: " + err.message;
                authStatusMsg.style.display = 'block';
            });
        });
    }

    // Handle Registration Submit
    if (registerForm) {
        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            authStatusMsg.style.display = 'none';

            const payload = {
                username: document.getElementById('reg-username').value,
                email: document.getElementById('reg-email').value,
                password: document.getElementById('reg-password').value
            };

            fetch('register.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            .then(res => res.json())
            .then(res => {
                if (res.status === 'success') {
                    authStatusMsg.className = "save-status-message save-status-success";
                    authStatusMsg.innerText = "✓ Account created! Switching to Sign In...";
                    authStatusMsg.style.display = 'block';
                    
                    setTimeout(() => {
                        showLoginTab();
                        document.getElementById('login-username').value = payload.username;
                    }, 2000);
                } else {
                    authStatusMsg.className = "save-status-message save-status-error";
                    authStatusMsg.innerText = "✗ " + res.message;
                    authStatusMsg.style.display = 'block';
                }
            })
            .catch(err => {
                authStatusMsg.className = "save-status-message save-status-error";
                authStatusMsg.innerText = "✗ Connection error: " + err.message;
                authStatusMsg.style.display = 'block';
            });
        });
    }

    // Handle Logout Submit
    function handleLogout(e) {
        e.preventDefault();
        fetch('logout.php')
            .then(res => res.json())
            .then(res => {
                if (res.status === 'success') {
                    checkUserSession();
                }
            })
            .catch(err => console.log('Logout failed: ', err));
    }

    // --- CONFIGURATION LIST LOADING & DYNAMIC COLUMN ACTIONS ---

    function loadRecentConfigs() {
        // Toggle endpoint, headers, and titles based on session state
        const endpoint = isLoggedIn ? 'get_user_configs.php' : 'get_configs.php';
        
        if (isLoggedIn) {
            sizingTableTitle.innerText = "My Sized Architectures Dashboard";
            sizingTableDesc.innerText = "Your private saved configurations. Click a row to reload it in the simulator, or delete old logs.";
            thDesigner.classList.add('hidden-col');
            thActions.classList.remove('hidden');
        } else {
            sizingTableTitle.innerText = "Recent Sized Microgrids Log";
            sizingTableDesc.innerText = "Calculated and saved system designs on this local database server.";
            thDesigner.classList.remove('hidden-col');
            thActions.classList.add('hidden');
        }

        fetch(endpoint)
            .then(response => {
                if (!response.ok) {
                    throw new Error('Database logs not connected.');
                }
                return response.json();
            })
            .then(res => {
                if (res.status === 'success' && res.data.length > 0) {
                    recentConfigsList.innerHTML = '';
                    
                    res.data.forEach(config => {
                        const tr = document.createElement('tr');
                        tr.className = "clickable-row";
                        tr.setAttribute('data-solar', config.solar_size);
                        tr.setAttribute('data-wind', config.wind_size);
                        tr.setAttribute('data-battery', config.battery_size);

                        const designerName = config.username || "Anonymous";
                        const profileText = config.location_profile.charAt(0).toUpperCase() + config.location_profile.slice(1);
                        const dateObj = new Date(config.created_at);
                        const dateFormatted = dateObj.toLocaleDateString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit'});

                        let columnsHTML = "";
                        
                        if (!isLoggedIn) {
                            columnsHTML += `<td style="font-weight: 500; color: #fff;" class="td-designer">${designerName}</td>`;
                        }
                        
                        columnsHTML += `
                            <td>${profileText}</td>
                            <td>${config.autonomy}%</td>
                            <td style="color: var(--color-solar); font-weight: 600;">${parseFloat(config.solar_size).toFixed(1)} kWp</td>
                            <td style="color: var(--color-wind); font-weight: 600;">${parseFloat(config.wind_size).toFixed(1)} kW</td>
                            <td style="color: var(--color-battery); font-weight: 600;">${parseFloat(config.battery_size).toFixed(1)} kWh</td>
                            <td style="font-weight: 600;">$${Math.round(config.total_cost).toLocaleString()}</td>
                            <td>${parseFloat(config.payback_years).toFixed(1)} Yrs</td>
                            <td>${dateFormatted}</td>
                        `;

                        if (isLoggedIn) {
                            columnsHTML += `
                                <td class="td-actions">
                                    <button class="btn-delete-log" data-id="${config.id}">Delete</button>
                                </td>
                            `;
                        }

                        tr.innerHTML = columnsHTML;
                        recentConfigsList.appendChild(tr);
                    });

                    // Bind Row Clicks (excluding clicks targeting the delete button)
                    bindTableEvents();
                } else {
                    recentConfigsList.innerHTML = `
                        <tr>
                            <td colspan="${isLoggedIn ? 8 : 9}" class="table-placeholder-msg">
                                ${isLoggedIn ? "You haven't saved any system architectures yet." : "No public configurations logged. Run setup_db.php to configure database."}
                            </td>
                        </tr>
                    `;
                }
            })
            .catch(err => {
                console.log("Database fetch failed: ", err.message);
                recentConfigsList.innerHTML = `
                    <tr>
                        <td colspan="${isLoggedIn ? 8 : 9}" class="table-placeholder-msg">
                            Awaiting database sync. Make sure to run <a href="setup_db.php" target="_blank" class="text-accent">setup_db.php</a> to configure database.
                        </td>
                    </tr>
                `;
            });
    }

    function bindTableEvents() {
        const rows = recentConfigsList.querySelectorAll('tr.clickable-row');
        
        rows.forEach(row => {
            row.addEventListener('click', (e) => {
                // If user clicked the delete button, ignore the row reload trigger
                if (e.target.classList.contains('btn-delete-log')) {
                    handleDeleteConfig(e.target.getAttribute('data-id'));
                    return;
                }

                // Load row params back to simulator variables
                solarSize = parseFloat(row.getAttribute('data-solar'));
                windSize = parseFloat(row.getAttribute('data-wind'));
                batteryCapacity = parseFloat(row.getAttribute('data-battery'));
                batteryEnergy = batteryCapacity * 0.50; // Reset charge

                // Update simulation labels
                document.querySelector('.card-solar .tele-title').innerText = `Solar Gen (Sized: ${solarSize.toFixed(1)}kW)`;
                document.querySelector('.card-wind .tele-title').innerText = `Wind Gen (Sized: ${windSize.toFixed(1)}kW)`;
                document.querySelector('.card-battery .tele-title').innerText = `Battery SOC (Sized: ${batteryCapacity.toFixed(1)}kWh)`;

                // Smooth scroll simulator card into window viewport
                document.getElementById('simulator').scrollIntoView({ behavior: 'smooth' });

                // Highlight load via brief custom message trigger
                const flashCard = document.querySelector('.panel-controls');
                flashCard.style.boxShadow = '0 0 20px rgba(34, 211, 238, 0.4)';
                setTimeout(() => {
                    flashCard.style.boxShadow = '';
                }, 1000);
            });
        });
    }

    function handleDeleteConfig(configId) {
        if (!confirm("Are you sure you want to delete this configuration log?")) return;

        fetch('delete_config.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ config_id: parseInt(configId) })
        })
        .then(res => res.json())
        .then(res => {
            if (res.status === 'success') {
                loadRecentConfigs();
            } else {
                alert("Could not delete record: " + res.message);
            }
        })
        .catch(err => alert("Connection error deleting config: " + err.message));
    }

    // Save Sizing Submit Handler
    if (saveForm) {
        saveForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const btnSave = document.getElementById('btn-save-db');
            btnSave.disabled = true;
            btnSave.innerText = "Saving Sizing...";

            const monthlyBill = parseFloat(document.getElementById('monthly-bill').value);
            const envProfile = document.getElementById('env-profile').value;
            const autonomyTarget = parseFloat(document.querySelector('input[name="autonomy"]:checked').value);

            const avgGridCost = 0.16;
            const monthlyKwh = monthlyBill / avgGridCost;
            const dailyKwh = monthlyKwh / 30.0;
            const autonomyFraction = autonomyTarget / 100.0;
            
            const costSolarPerKw = 1500;
            const costWindPerKw = 2200;
            const costBatteryPerKwh = 550;
            const rawCost = (calcSolarSize * costSolarPerKw) + (calcWindSize * costWindPerKw) + (calcBatteryCapacity * costBatteryPerKwh);
            const netCost = rawCost * 0.70;

            const annualSavings = (dailyKwh * 365.0) * autonomyFraction * avgGridCost;
            const paybackPeriod = netCost / annualSavings;
            const co2SavingsTons = ((dailyKwh * 365.0) * autonomyFraction * 0.40) / 1000.0;

            const payload = {
                username: document.getElementById('save-username').value,
                email: document.getElementById('save-email').value,
                monthly_bill: monthlyBill,
                location_profile: envProfile,
                autonomy: autonomyTarget,
                solar_size: calcSolarSize,
                wind_size: calcWindSize,
                battery_size: calcBatteryCapacity,
                total_cost: netCost,
                payback_years: paybackPeriod,
                co2_offset: co2SavingsTons
            };

            fetch('save_config.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            })
            .then(response => response.json())
            .then(res => {
                btnSave.disabled = false;
                btnSave.innerText = "Save Config to Database";

                if (res.status === 'success') {
                    saveStatusMsg.className = "save-status-message save-status-success";
                    saveStatusMsg.innerText = "✓ Configuration saved to database!";
                    
                    // Reset fields only if user is guest (otherwise name/email are locked)
                    if (!isLoggedIn) {
                        saveForm.reset();
                    }
                    
                    loadRecentConfigs();
                    
                    setTimeout(() => {
                        saveStatusMsg.style.display = 'none';
                    }, 4000);
                } else {
                    saveStatusMsg.className = "save-status-message save-status-error";
                    saveStatusMsg.innerText = "✗ Save failed: " + res.message;
                }
            })
            .catch(err => {
                btnSave.disabled = false;
                btnSave.innerText = "Save Config to Database";
                saveStatusMsg.className = "save-status-message save-status-error";
                saveStatusMsg.innerText = "✗ Connection failed: " + err.message;
            });
        });
    }

    // --- LIVE WEATHER API SYNC FLOW ---
    const btnWeatherSync = document.getElementById('btn-weather-sync');
    const inputWeatherCity = document.getElementById('input-weather-city');
    const weatherSyncStatus = document.getElementById('weather-sync-status');

    function getWeatherCodeDescription(code) {
        if (code === 0) return "Clear Sky";
        if (code >= 1 && code <= 3) return "Partly Cloudy";
        if (code === 45 || code === 48) return "Foggy";
        if (code >= 51 && code <= 57) return "Drizzle";
        if (code >= 61 && code <= 67) return "Rainy";
        if (code >= 80 && code <= 82) return "Rain Showers";
        if (code >= 71 && code <= 77) return "Snowy";
        if (code >= 85 && code <= 86) return "Snow Showers";
        if (code >= 95 && code <= 99) return "Thunderstorms";
        return "Overcast";
    }

    if (btnWeatherSync) {
        btnWeatherSync.addEventListener('click', () => {
            const cityName = inputWeatherCity.value.trim();
            if (!cityName) {
                showWeatherStatus("⚠️ Please enter a city name first.", "error");
                return;
            }

            btnWeatherSync.disabled = true;
            btnWeatherSync.innerText = "Syncing...";
            showWeatherStatus("⚡ Querying local coordinates...", "loading");

            // Step 1: Query Geocoding coordinates from Open-Meteo
            fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`)
                .then(response => {
                    if (!response.ok) {
                        throw new Error("Geocoding lookup server down.");
                    }
                    return response.json();
                })
                .then(geoData => {
                    if (!geoData.results || geoData.results.length === 0) {
                        throw new Error(`City '${cityName}' not found.`);
                    }

                    const cityInfo = geoData.results[0];
                    const lat = cityInfo.latitude;
                    const lon = cityInfo.longitude;
                    const resolvedName = `${cityInfo.name}, ${cityInfo.country_code || cityInfo.country}`;

                    showWeatherStatus(`✓ Resolved: ${resolvedName}. Fetching real-time forecast data...`, "loading");

                    // Step 2: Fetch current weather metrics using resolved coordinates
                    return fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m,weather_code,shortwave_radiation&wind_speed_unit=ms`)
                        .then(response => {
                            if (!response.ok) {
                                throw new Error("Weather forecast server down.");
                            }
                            return response.json();
                        })
                        .then(weatherData => {
                            const current = weatherData.current;
                            const solarShortwave = parseFloat(current.shortwave_radiation || 0);
                            const rawWindSpeed = parseFloat(current.wind_speed_10m || 0);
                            const temperature = parseFloat(current.temperature_2m || 0);
                            const weatherCode = parseInt(current.weather_code || 0);

                            // Sizing/mapping metrics: Peak shortwave radiation ≈ 1000 W/m²
                            const parsedSolarPercent = Math.round(Math.min(100, Math.max(0, solarShortwave / 10)));
                            const parsedWindSpeed = Math.min(25.0, Math.max(0.0, rawWindSpeed)); // slider is max 25 m/s

                            // Update range inputs programmatically
                            inputSolar.value = parsedSolarPercent;
                            inputSolar.dispatchEvent(new Event('input'));

                            inputWind.value = parsedWindSpeed;
                            inputWind.dispatchEvent(new Event('input'));

                            // Render success status message
                            const weatherText = getWeatherCodeDescription(weatherCode);
                            showWeatherStatus(
                                `✓ **${resolvedName}** synced successfully!<br>` +
                                `• Condition: **${weatherText}** (${temperature.toFixed(1)}°C)<br>` +
                                `• Solar Irradiance: **${parsedSolarPercent}%** (${solarShortwave.toFixed(0)} W/m²)<br>` +
                                `• Wind Velocity: **${parsedWindSpeed.toFixed(1)} m/s**`,
                                "success"
                            );

                            btnWeatherSync.disabled = false;
                            btnWeatherSync.innerText = "Sync";
                            inputWeatherCity.value = ""; // Clear input
                        });
                })
                .catch(err => {
                    showWeatherStatus(`✗ Sync failed: ${err.message}`, "error");
                    btnWeatherSync.disabled = false;
                    btnWeatherSync.innerText = "Sync";
                });
        });
    }

    function showWeatherStatus(message, type) {
        if (!weatherSyncStatus) return;
        weatherSyncStatus.innerHTML = message;
        weatherSyncStatus.classList.remove('hidden', 'weather-status-loading', 'weather-status-success', 'weather-status-error');
        
        if (type === "loading") {
            weatherSyncStatus.classList.add('weather-status-loading');
        } else if (type === "success") {
            weatherSyncStatus.classList.add('weather-status-success');
        } else if (type === "error") {
            weatherSyncStatus.classList.add('weather-status-error');
        }
    }

    // --- INITIALIZE APPLICATION INTERFACES ---
    initChart();
    
    // Check if running on local file:// protocol (blocks AJAX fetch operations)
    if (window.location.protocol === 'file:') {
        const warningBanner = document.getElementById('protocol-warning');
        if (warningBanner) {
            warningBanner.classList.remove('hidden');
        }
        
        // Lock Auth buttons to explain requirement
        if (btnAuthTrigger) {
            btnAuthTrigger.disabled = true;
            btnAuthTrigger.style.opacity = '0.5';
            btnAuthTrigger.style.cursor = 'not-allowed';
            btnAuthTrigger.title = "Database features require running under http://localhost local server.";
        }
        
        // Keep logs table showing a clean warning
        recentConfigsList.innerHTML = `
            <tr>
                <td colspan="9" class="table-placeholder-msg">
                    ⚠️ Sizing database features are disabled on the file:// protocol. Load the site via <a href="http://localhost/hybrid-energy-project/index.html" class="text-accent">http://localhost/hybrid-energy-project/index.html</a> to view logs.
                </td>
            </tr>
        `;
    } else {
        // Safe to run session checks
        checkUserSession();
    }
    
    // Core simulation interval loop
    setInterval(simulationTick, 1000);
});
