import React, { useState } from 'react';
import './CostEstimator.css';

const CostEstimator = () => {
  const [area, setArea] = useState('');
  const [floors, setFloors] = useState(1);
  const [projectType, setProjectType] = useState('residential');
  const [material, setMaterial] = useState('standard');
  const [finishLevel, setFinishLevel] = useState('mid');
  const [locationZone, setLocationZone] = useState('tier2');
  const [hasBasement, setHasBasement] = useState(false);
  const [includeInteriors, setIncludeInteriors] = useState(true);
  const [contingencyPct, setContingencyPct] = useState(5);
  const [taxPct, setTaxPct] = useState(13);
  const [estimate, setEstimate] = useState(null);
  const [errors, setErrors] = useState({});

  // Base structure rates per sqm (approximate) by project type
  const baseStructureRates = {
    residential: 18000,
    commercial: 22000,
    industrial: 26000,
  };

  // Material quality multipliers
  const materialMultipliers = {
    basic: 0.9,
    standard: 1,
    premium: 1.18,
    luxury: 1.35,
  };

  // Finish level (interior) cost per sqm
  const interiorRates = {
    bare: 0,
    mid: 4500,
    high: 8000,
  };

  // Location multiplier (tier of city / region)
  const locationMultipliers = {
    metro: 1.18,
    tier2: 1.05,
    rural: 0.9,
  };

  const validateInputs = () => {
    const newErrors = {};
    const areaVal = parseFloat(area);
    const floorsVal = parseInt(floors, 10);

    if (isNaN(areaVal) || areaVal <= 0) {
      newErrors.area = 'Enter a valid built-up area greater than 0.';
    }
    if (isNaN(floorsVal) || floorsVal <= 0) {
      newErrors.floors = 'Floors must be at least 1.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const formatRs = (value) =>
    value.toLocaleString('en-IN', { maximumFractionDigits: 0 });

  const calculateEstimate = () => {
    if (!validateInputs()) return;

    const areaVal = parseFloat(area);
    const floorsVal = parseInt(floors, 10);

    const builtUpArea = areaVal * floorsVal;

    const baseRate = baseStructureRates[projectType] || baseStructureRates.residential;
    const materialFactor = materialMultipliers[material] || 1;
    const locationFactor = locationMultipliers[locationZone] || 1;

    const floorFactor = 1 + (floorsVal - 1) * 0.05; // +5% per extra floor

    const structureCost =
      builtUpArea * baseRate * materialFactor * locationFactor * floorFactor;

    const basementCost = hasBasement ? areaVal * baseRate * 1.2 : 0;

    const interiorRate = interiorRates[finishLevel] || 0;
    const interiorCost = includeInteriors ? builtUpArea * interiorRate : 0;

    const externalWorks = 0.08 * structureCost; // site development, boundary, etc.
    const professionalFees = 0.05 * (structureCost + interiorCost); // architect/engineer

    const baseSubtotal =
      structureCost + basementCost + interiorCost + externalWorks + professionalFees;

    const contingency = (Number(contingencyPct) / 100) * baseSubtotal;
    const subtotalWithContingency = baseSubtotal + contingency;
    const tax = (Number(taxPct) / 100) * subtotalWithContingency;

    const total = subtotalWithContingency + tax;
    const costPerSqm = total / builtUpArea;

    const conservative = total * 0.9;
    const aggressive = total * 1.1;

    setEstimate({
      builtUpArea,
      structureCost,
      basementCost,
      interiorCost,
      externalWorks,
      professionalFees,
      contingency,
      tax,
      total,
      costPerSqm,
      conservative,
      aggressive,
    });
  };

  return (
    <div className="estimator-page layout-page">
      <div className="estimator-container card-shell card-shell--dashboard">
        <div className="estimator-header">
          <div>
            <h1>Smart Construction Cost Estimator</h1>
            <p>
              Get a structured estimate with breakdown for structure, interiors, external
              works, professional fees, contingency, and taxes.
            </p>
          </div>
        </div>

        <div className="estimator-grid">
          <div className="estimator-form-panel">
            <h2>Project Inputs</h2>
            <div className="input-grid">
              <div className="input-group">
                <label>Built-up Area per Floor (sqm)</label>
                <input
                  type="number"
                  min="1"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. 120"
                />
                {errors.area && <span className="field-error">{errors.area}</span>}
              </div>

              <div className="input-group">
                <label>Number of Floors</label>
                <input
                  type="number"
                  min="1"
                  value={floors}
                  onChange={(e) => setFloors(e.target.value)}
                />
                {errors.floors && <span className="field-error">{errors.floors}</span>}
              </div>

              <div className="input-group">
                <label>Project Type</label>
                <select
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value)}
                >
                  <option value="residential">Residential</option>
                  <option value="commercial">Commercial</option>
                  <option value="industrial">Industrial</option>
                </select>
              </div>

              <div className="input-group">
                <label>Material Quality</label>
                <select
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                >
                  <option value="basic">Basic Economy</option>
                  <option value="standard">Standard</option>
                  <option value="premium">Premium</option>
                  <option value="luxury">Luxury</option>
                </select>
              </div>

              <div className="input-group">
                <label>Interior Finish Level</label>
                <select
                  value={finishLevel}
                  onChange={(e) => setFinishLevel(e.target.value)}
                >
                  <option value="bare">Shell &amp; Core Only</option>
                  <option value="mid">Mid Level Finishes</option>
                  <option value="high">High-end Finishes</option>
                </select>
              </div>

              <div className="input-group">
                <label>Location Cost Zone</label>
                <select
                  value={locationZone}
                  onChange={(e) => setLocationZone(e.target.value)}
                >
                  <option value="metro">Metro / High-cost City</option>
                  <option value="tier2">Tier-2 City</option>
                  <option value="rural">Rural / Low-cost Area</option>
                </select>
              </div>

              <div className="input-group checkbox-group">
                <label>
                  <input
                    type="checkbox"
                    checked={hasBasement}
                    onChange={(e) => setHasBasement(e.target.checked)}
                  />
                  Include single-level basement
                </label>
              </div>

              <div className="input-group checkbox-group">
                <label>
                  <input
                    type="checkbox"
                    checked={includeInteriors}
                    onChange={(e) => setIncludeInteriors(e.target.checked)}
                  />
                  Include interior fit-out costs
                </label>
              </div>

              <div className="input-group">
                <label>Contingency (%)</label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={contingencyPct}
                  onChange={(e) => setContingencyPct(e.target.value)}
                />
              </div>

              <div className="input-group">
                <label>Tax / VAT (%)</label>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={taxPct}
                  onChange={(e) => setTaxPct(e.target.value)}
                />
              </div>
            </div>

            <div className="estimator-actions">
              <button type="button" className="btn-primary btn-sm" onClick={calculateEstimate}>
                Calculate Estimate
              </button>
            </div>
          </div>

          <div className="estimator-result-panel">
            {!estimate ? (
              <div className="result-placeholder">
                <h2>Estimate Preview</h2>
                <p>
                  Enter the key parameters on the left and click{' '}
                  <strong>Calculate Estimate</strong> to see a full breakdown.
                </p>
              </div>
            ) : (
              <>
                <div className="result-summary">
                  <div className="summary-card">
                    <span className="summary-label">Total Estimated Cost</span>
                    <span className="summary-value">
                      ₹ {formatRs(estimate.total)}
                    </span>
                    <span className="summary-sub">
                      Cost per sqm: ₹ {formatRs(estimate.costPerSqm)}
                    </span>
                  </div>
                  <div className="summary-card">
                    <span className="summary-label">Estimated Range</span>
                    <span className="summary-range">
                      ₹ {formatRs(estimate.conservative)} – ₹{' '}
                      {formatRs(estimate.aggressive)}
                    </span>
                    <span className="summary-sub">
                      (±10% band for market variation)
                    </span>
                  </div>
                  <div className="summary-card">
                    <span className="summary-label">Total Built-up Area</span>
                    <span className="summary-value">
                      {estimate.builtUpArea.toLocaleString('en-IN')} sqm
                    </span>
                    <span className="summary-sub">
                      Input: {area} sqm × {floors} floors
                    </span>
                  </div>
                </div>

                <div className="result-breakdown table-shell">
                  <table>
                    <thead>
                      <tr>
                        <th>Component</th>
                        <th>Amount (₹)</th>
                        <th>Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Structure &amp; Shell</td>
                        <td>{formatRs(estimate.structureCost)}</td>
                        <td>
                          {((estimate.structureCost / estimate.total) * 100).toFixed(1)}%
                        </td>
                      </tr>
                      {estimate.basementCost > 0 && (
                        <tr>
                          <td>Basement</td>
                          <td>{formatRs(estimate.basementCost)}</td>
                          <td>
                            {((estimate.basementCost / estimate.total) * 100).toFixed(1)}%
                          </td>
                        </tr>
                      )}
                      {estimate.interiorCost > 0 && (
                        <tr>
                          <td>Interiors</td>
                          <td>{formatRs(estimate.interiorCost)}</td>
                          <td>
                            {((estimate.interiorCost / estimate.total) * 100).toFixed(1)}%
                          </td>
                        </tr>
                      )}
                      <tr>
                        <td>External Works &amp; Site</td>
                        <td>{formatRs(estimate.externalWorks)}</td>
                        <td>
                          {((estimate.externalWorks / estimate.total) * 100).toFixed(1)}%
                        </td>
                      </tr>
                      <tr>
                        <td>Professional Fees</td>
                        <td>{formatRs(estimate.professionalFees)}</td>
                        <td>
                          {((estimate.professionalFees / estimate.total) * 100).toFixed(1)}%
                        </td>
                      </tr>
                      <tr>
                        <td>Contingency ({contingencyPct}%)</td>
                        <td>{formatRs(estimate.contingency)}</td>
                        <td>
                          {((estimate.contingency / estimate.total) * 100).toFixed(1)}%
                        </td>
                      </tr>
                      <tr>
                        <td>Tax / VAT ({taxPct}%)</td>
                        <td>{formatRs(estimate.tax)}</td>
                        <td>
                          {((estimate.tax / estimate.total) * 100).toFixed(1)}%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="disclaimer">
                  This is a planning-level estimate based on standard rate assumptions.
                  Actual costs depend on detailed drawings, soil conditions, contractor
                  quotes, and market fluctuations.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CostEstimator;
