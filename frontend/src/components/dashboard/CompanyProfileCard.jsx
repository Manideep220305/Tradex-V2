const CompanyProfileCard = ({ profile }) => {
  if (!profile) return null;

  return (
    <div className="company-profile-card">
      <div className="company-logo-wrap">
        {profile.logo ? (
          <img
            src={profile.logo}
            alt={`${profile.name || profile.ticker || 'Company'} logo`}
            className="company-logo"
          />
        ) : (
          <div className="company-logo-placeholder" />
        )}
      </div>
      <div className="company-profile-copy">
        <div className="company-name">{profile.name || profile.ticker || 'Company'}</div>
        <div className="company-subtitle">
          {[profile.exchange, profile.finnhubIndustry, profile.country].filter(Boolean).join(' · ')}
        </div>
      </div>
    </div>
  );
};

export default CompanyProfileCard;
