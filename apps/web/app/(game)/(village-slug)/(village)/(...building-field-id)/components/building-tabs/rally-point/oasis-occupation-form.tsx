import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { AttackTargetDescription } from 'app/(game)/(village-slug)/components/send-troops/components/attack-target-description';
import { OasisOccupationConfirmationContent } from 'app/(game)/(village-slug)/components/send-troops/components/oasis-occupation-confirmation-content';
import { TroopSelectionForm } from 'app/(game)/(village-slug)/components/send-troops/components/troop-selection-form';
import { useOasisOccupationTroopForm } from 'app/(game)/(village-slug)/components/send-troops/hooks/use-oasis-occupation-troop-form';
import { usePreferences } from 'app/(game)/(village-slug)/hooks/use-preferences';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { Dialog, DialogContent } from 'app/components/ui/dialog';

export const OasisOccupationForm = () => {
  const { t } = useTranslation();
  const { preferences } = usePreferences();
  const navigate = useNavigate();
  const { formData, isConfirmationStepOpen, ...oasisOccupationForm } =
    useOasisOccupationTroopForm({
      onSuccess: () => {
        if (preferences.isAutomaticNavigationAfterSendUnitsEnabled) {
          navigate('..', { relative: 'path' });
        }
      },
    });
  const {
    attackTarget,
    closeConfirmationStep,
    disabledUnitTiers,
    form,
    onFormSubmit,
  } = oasisOccupationForm;

  return (
    <Section>
      <SectionContent>
        <Text as="h2">{t('Occupy oasis')}</Text>
      </SectionContent>
      <SectionContent>
        <TroopSelectionForm
          form={form}
          onSubmit={onFormSubmit}
          units={{
            disabledUnitTiers,
          }}
          target={{
            selector: 'coordinates',
            wrapperClassName: 'flex flex-wrap items-start gap-4',
            extraContent: (
              <AttackTargetDescription
                attackTarget={attackTarget}
                className="w-full text-muted-foreground"
              />
            ),
          }}
          footer={{
            content: <Button type="submit">{t('Confirm')}</Button>,
          }}
        />
        {formData && (
          <Dialog
            open={isConfirmationStepOpen}
            onOpenChange={(open) => !open && closeConfirmationStep()}
          >
            <DialogContent>
              <OasisOccupationConfirmationContent
                {...oasisOccupationForm}
                formData={formData}
              />
            </DialogContent>
          </Dialog>
        )}
      </SectionContent>
    </Section>
  );
};
